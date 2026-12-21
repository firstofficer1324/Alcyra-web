(function () {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const state = {
    worker: null,
    sequence: 0,
    pending: new Map(),
    ready: false,
    running: false,
    editor: null,
    fallback: null
  };

  const starterQueries = {
    starter: {
      task: "Browse recent orders",
      sql: `SELECT
    order_id,
    order_date,
    order_status,
    order_total
FROM orders
ORDER BY order_date DESC
LIMIT 10;`
    },
    customers: {
      task: "Explore customers",
      sql: `SELECT *
FROM customers
ORDER BY customer_name;`
    },
    filter: {
      task: "Filter delivered orders",
      sql: `SELECT order_id, customer_id, order_date, order_total
FROM orders
WHERE order_status = 'Delivered'
ORDER BY order_total DESC;`
    },
    group: {
      task: "Count orders by status",
      sql: `SELECT order_status, COUNT(*) AS order_count
FROM orders
GROUP BY order_status
ORDER BY order_count DESC;`
    },
    join: {
      task: "Join orders to customers",
      sql: `SELECT
    o.order_id,
    c.customer_name,
    o.order_date,
    o.order_status,
    o.order_total
FROM orders AS o
JOIN customers AS c
    ON o.customer_id = c.customer_id
ORDER BY o.order_date DESC
LIMIT 12;`
    },
    revenue: {
      task: "Revenue by product category",
      sql: `SELECT
    c.category_name,
    ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100.0))::numeric, 2) AS net_revenue
FROM categories AS c
JOIN products AS p ON p.category_id = c.category_id
JOIN order_items AS oi ON oi.product_id = p.product_id
JOIN orders AS o ON o.order_id = oi.order_id
WHERE o.order_status <> 'Cancelled'
GROUP BY c.category_name
ORDER BY net_revenue DESC;`
    },
    media: {
      task: "List documentary titles",
      sql: `SELECT title_name, content_type, genre, release_year
FROM titles
WHERE content_type = 'Documentary'
ORDER BY release_year DESC, title_name;`
    },
    marketing: {
      task: "Summarise campaign budgets by channel",
      sql: `SELECT channel, SUM(budget) AS total_budget
FROM campaigns
GROUP BY channel
ORDER BY total_budget DESC;`
    }
  };

  function setEngineState(label, mode) {
    const node = $("#engineState");
    node.className = "engine-state" + (mode ? ` ${mode}` : "");
    node.innerHTML = `<i></i>${label}`;
  }

  function setHint(text) {
    $("#runHint").textContent = text;
  }

  function setEditorValue(value) {
    if (state.editor) state.editor.setValue(value);
    else if (state.fallback) state.fallback.value = value;
  }

  function getEditorValue() {
    if (state.editor) return state.editor.getValue();
    return state.fallback ? state.fallback.value : "";
  }

  function buildWorker() {
    const worker = new Worker("worker.js", { type: "module", name: "stratocrux-pglite" });
    worker.addEventListener("message", (event) => {
      const message = event.data || {};
      const pending = state.pending.get(message.requestId);
      if (!pending) return;
      clearTimeout(pending.timer);
      state.pending.delete(message.requestId);
      if (message.ok) pending.resolve(message.data);
      else pending.reject(new Error(message.error || "The database could not complete that request."));
    });
    worker.addEventListener("error", (event) => {
      const message = event.message || "The SQL engine stopped unexpectedly.";
      for (const pending of state.pending.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error(message));
      }
      state.pending.clear();
      state.ready = false;
      setEngineState("ENGINE ERROR / RELOAD TO RETRY", "error");
      setHint("The database worker stopped. Reload this page to start a fresh sandbox.");
      $("#runButton").disabled = true;
      $("#resetButton").disabled = true;
    });
    return worker;
  }

  function request(action, payload, timeoutMs) {
    return new Promise((resolve, reject) => {
      const requestId = ++state.sequence;
      const timer = setTimeout(() => {
        state.pending.delete(requestId);
        reject(new Error("The request took too long. Reload the page to start a fresh sandbox."));
      }, timeoutMs || 30000);
      state.pending.set(requestId, { resolve, reject, timer });
      state.worker.postMessage({ requestId, action, ...(payload || {}) });
    });
  }

  function renderSchema(tables) {
    const target = $("#tableList");
    target.replaceChildren();
    $("#tableCount").textContent = `${tables.length} TABLES`;

    const groups = [
      { label: "COMMERCE", names: ["customers", "categories", "products", "orders", "order_items", "payments"] },
      { label: "MEDIA", names: ["viewers", "titles", "watch_history"] },
      { label: "MARKETING", names: ["campaigns", "contacts", "campaign_touches"] }
    ];

    groups.forEach((group) => {
      const groupedTables = tables.filter((table) => group.names.includes(table.name));
      if (!groupedTables.length) return;
      const wrapper = document.createElement("div");
      wrapper.className = "table-group";
      const heading = document.createElement("div");
      heading.className = "table-group-heading";
      heading.textContent = group.label;
      wrapper.appendChild(heading);
      groupedTables.forEach((table) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "table-item";
        button.innerHTML = `${escapeHtml(table.name)}<small>${table.columns.length} COLUMNS · VIEW SAMPLE</small>`;
        button.title = `Load a preview query for ${table.name}`;
        button.addEventListener("click", () => {
          setEditorValue(`SELECT *\nFROM ${quoteIdentifier(table.name)}\nLIMIT 20;`);
          setHint(`Loaded a preview query for ${table.name}. Press Run Query.`);
          if (state.editor) state.editor.focus();
        });
        wrapper.appendChild(button);
      });
      target.appendChild(wrapper);
    });
  }

  function quoteIdentifier(value) {
    return `"${String(value).replaceAll('"', '""')}"`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function clearOutput() {
    $("#resultOutput").replaceChildren();
    $("#resultMeta").textContent = "WAITING FOR QUERY";
  }

  function renderResults(results, elapsedMs) {
    const output = $("#resultOutput");
    output.replaceChildren();
    const meaningful = Array.isArray(results) ? results : [];
    let visibleRows = 0;
    let sets = 0;

    meaningful.forEach((result, index) => {
      const hasColumns = Array.isArray(result.columns) && result.columns.length > 0;
      const rows = Array.isArray(result.rows) ? result.rows : [];
      const block = document.createElement("div");
      block.className = "result-block";
      const summary = document.createElement("div");
      summary.className = "result-summary";
      const left = document.createElement("span");
      const right = document.createElement("b");
      left.textContent = `${index + 1}. ${result.command || "STATEMENT"}`;
      right.textContent = hasColumns ? `${rows.length} ROWS RETURNED` : `${result.affectedRows ?? result.rowCount ?? 0} ROWS AFFECTED`;
      summary.append(left, right);
      block.appendChild(summary);

      if (hasColumns) {
        sets += 1;
        visibleRows += rows.length;
        const wrap = document.createElement("div");
        wrap.className = "result-table-wrap";
        const table = document.createElement("table");
        table.className = "result-table";
        const thead = document.createElement("thead");
        const headRow = document.createElement("tr");
        result.columns.forEach((column) => {
          const th = document.createElement("th");
          th.textContent = column;
          headRow.appendChild(th);
        });
        thead.appendChild(headRow);
        table.appendChild(thead);
        const tbody = document.createElement("tbody");
        rows.slice(0, 100).forEach((row) => {
          const tr = document.createElement("tr");
          result.columns.forEach((column) => {
            const td = document.createElement("td");
            const value = row[column];
            if (value === null || value === undefined) {
              td.textContent = "NULL";
              td.className = "null-value";
            } else if (typeof value === "object") {
              td.textContent = JSON.stringify(value);
            } else {
              td.textContent = String(value);
            }
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        wrap.appendChild(table);
        block.appendChild(wrap);
        if (rows.length > 100) {
          const warning = document.createElement("div");
          warning.className = "result-warning";
          warning.textContent = `Showing the first 100 of ${rows.length} returned rows.`;
          block.appendChild(warning);
        }
      } else {
        const message = document.createElement("div");
        message.className = "result-message";
        message.textContent = `${result.command || "Statement"} completed. ${result.affectedRows ?? result.rowCount ?? 0} row(s) affected.`;
        block.appendChild(message);
      }
      output.appendChild(block);
    });

    if (!meaningful.length) {
      const message = document.createElement("div");
      message.className = "result-message";
      message.textContent = "The query completed. No result set was returned.";
      output.appendChild(message);
    }
    $("#resultMeta").textContent = `${sets} RESULT SET${sets === 1 ? "" : "S"} · ${visibleRows} ROWS · ${(elapsedMs / 1000).toFixed(2)}S`;
  }

  function renderError(error) {
    const output = $("#resultOutput");
    output.replaceChildren();
    const message = document.createElement("div");
    message.className = "result-message error-message";
    message.textContent = error.message || String(error);
    output.appendChild(message);
    $("#resultMeta").textContent = "QUERY ERROR";
  }

  async function runQuery() {
    if (!state.ready || state.running) return;
    const sql = getEditorValue().trim();
    if (!sql) {
      setHint("Write a query first.");
      return;
    }
    state.running = true;
    $("#runButton").disabled = true;
    $("#runButton").textContent = "RUNNING…";
    setHint("Executing query in your browser…");
    clearOutput();
    const startedAt = performance.now();
    try {
      const data = await request("run", { sql }, 22000);
      renderResults(data.results, performance.now() - startedAt);
      setHint("Query complete. Your changes remain in this temporary browser session.");
    } catch (error) {
      renderError(error);
      setHint("Review the error, adjust your query and try again.");
    } finally {
      state.running = false;
      $("#runButton").disabled = !state.ready;
      $("#runButton").innerHTML = "<span>▶</span> RUN QUERY";
    }
  }

  async function resetDatabase() {
    if (!state.ready || state.running) return;
    const confirmed = window.confirm("Reset the Commerce database to its original sample data? Your table changes in this browser session will be lost.");
    if (!confirmed) return;
    state.running = true;
    $("#resetButton").disabled = true;
    $("#runButton").disabled = true;
    setHint("Rebuilding the original Commerce database…");
    setEngineState("RESETTING DATABASE", "");
    try {
      const data = await request("reset", {}, 45000);
      renderSchema(data.tables);
      setEditorValue(starterQueries.starter.sql);
      clearOutput();
      setEngineState("DATABASE READY", "ready");
      setHint("Database restored to its original sample data.");
    } catch (error) {
      renderError(error);
      setEngineState("RESET FAILED", "error");
      setHint(error.message);
    } finally {
      state.running = false;
      $("#runButton").disabled = !state.ready;
      $("#resetButton").disabled = !state.ready;
    }
  }

  function initialiseEditor() {
    const textarea = $("#sqlInput");
    if (window.CodeMirror) {
      state.editor = window.CodeMirror.fromTextArea(textarea, {
        mode: "text/x-pgsql",
        theme: "material-darker",
        lineNumbers: true,
        lineWrapping: false,
        indentUnit: 4,
        tabSize: 4,
        autofocus: false,
        matchBrackets: true,
        extraKeys: {
          "Ctrl-Enter": runQuery,
          "Cmd-Enter": runQuery,
          Tab: (editor) => editor.execCommand("insertSoftTab")
        }
      });
    } else {
      state.fallback = textarea;
      setHint("Code editor library unavailable; using the basic text editor. SQL execution can still work.");
    }
  }

  function bindControls() {
    $("#runButton").addEventListener("click", runQuery);
    $("#resetButton").addEventListener("click", resetDatabase);
    $("#clearButton").addEventListener("click", () => {
      setEditorValue("");
      clearOutput();
      if (state.editor) state.editor.focus();
    });
    $("#exampleSelect").addEventListener("change", (event) => {
      const example = starterQueries[event.target.value];
      if (example) {
        setEditorValue(example.sql);
        setHint(`Loaded: ${example.task}. Press Run Query when ready.`);
        if (state.editor) state.editor.focus();
      }
    });
    document.querySelectorAll("[data-query]").forEach((button) => {
      button.addEventListener("click", () => {
        setEditorValue(button.dataset.query);
        setHint("Example query loaded. Press Run Query.");
        if (state.editor) state.editor.focus();
      });
    });
  }

  async function start() {
    initialiseEditor();
    bindControls();
    setEngineState("CONNECTING TO DATABASE", "");
    state.worker = buildWorker();
    try {
      const data = await request("init", {}, 90000);
      renderSchema(data.tables);
      state.ready = true;
      $("#runButton").disabled = false;
      $("#resetButton").disabled = false;
      setEngineState("DATABASE READY", "ready");
      setHint("Ready. Press Ctrl / Cmd + Enter or Run Query.");
    } catch (error) {
      setEngineState("COULD NOT START ENGINE", "error");
      setHint(error.message + " Check your internet connection and reload the page.");
      const output = $("#resultOutput");
      output.replaceChildren();
      const message = document.createElement("div");
      message.className = "result-message error-message";
      message.textContent = "The PostgreSQL engine could not start. It is downloaded from the PGlite CDN the first time you open the lab. Check that your browser can access jsDelivr, then reload.";
      output.appendChild(message);
      $("#resultMeta").textContent = "ENGINE NOT READY";
    }
  }

  document.addEventListener("DOMContentLoaded", start);
})();
