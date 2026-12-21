-- STRATOCRUX SQL PRACTICE LAB / SUGGESTED SOLUTIONS
-- Original synthetic datasets generated specifically for StratoCrux.
-- Run each section in the matching dataset database.

-- COMMERCE / 01: Count orders by status
SELECT order_status, COUNT(*) AS order_count FROM orders GROUP BY order_status ORDER BY order_count DESC;

-- MEDIA / 02: Documentary titles, newest first
SELECT title_name, release_year FROM titles WHERE genre = 'Documentary' ORDER BY release_year DESC;

-- MARKETING / 03: Budget by channel
SELECT channel, SUM(budget) AS total_budget FROM campaigns GROUP BY channel ORDER BY total_budget DESC;

-- COMMERCE / 04: Top five products by net line revenue (excluding cancelled orders)
SELECT p.product_name, ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100.0)), 2) AS net_revenue
FROM products p JOIN order_items oi ON p.product_id = oi.product_id JOIN orders o ON o.order_id = oi.order_id
WHERE o.order_status <> 'Cancelled' GROUP BY p.product_id, p.product_name ORDER BY net_revenue DESC LIMIT 5;

-- MEDIA / 05: Viewers with at least three sessions
SELECT v.viewer_name, COUNT(*) AS sessions FROM viewers v JOIN watch_history w ON v.viewer_id = w.viewer_id
GROUP BY v.viewer_id, v.viewer_name HAVING COUNT(*) >= 3 ORDER BY sessions DESC;

-- MARKETING / 06: Click-through rate by channel
SELECT c.channel, ROUND(100.0 * SUM(t.clicked) / NULLIF(SUM(t.delivered), 0), 1) AS ctr_percent
FROM campaigns c JOIN campaign_touches t ON c.campaign_id = t.campaign_id GROUP BY c.channel ORDER BY ctr_percent DESC;

-- COMMERCE / 07: Rank customers by delivered spend
WITH customer_spend AS (SELECT c.customer_id, c.customer_name, SUM(o.order_total) AS delivered_spend
FROM customers c JOIN orders o ON c.customer_id = o.customer_id WHERE o.order_status = 'Delivered' GROUP BY c.customer_id, c.customer_name)
SELECT customer_name, delivered_spend, RANK() OVER (ORDER BY delivered_spend DESC) AS spend_rank FROM customer_spend ORDER BY spend_rank;

-- MEDIA / 08: Rank titles within each genre by average rating
WITH title_scores AS (SELECT t.title_id, t.title_name, t.genre, AVG(w.rating) AS average_rating
FROM titles t JOIN watch_history w ON t.title_id = w.title_id WHERE w.rating IS NOT NULL GROUP BY t.title_id, t.title_name, t.genre)
SELECT title_name, genre, ROUND(average_rating, 2) AS avg_rating, RANK() OVER (PARTITION BY genre ORDER BY average_rating DESC) AS genre_rank
FROM title_scores ORDER BY genre, genre_rank;
