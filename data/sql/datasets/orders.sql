-- StratoCrux Data / SQL practice dataset
-- Compatible with SQLite and PostgreSQL-style CREATE TABLE / INSERT syntax.
-- If your database already has a table named orders, rename or drop it before running this script.

CREATE TABLE orders (
    order_id INTEGER PRIMARY KEY,
    customer VARCHAR(50) NOT NULL,
    city VARCHAR(50) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) NOT NULL,
    order_date DATE NOT NULL
);

INSERT INTO orders (order_id, customer, city, amount, status, order_date) VALUES
(1001, 'Asha',  'Bengaluru', 1250.00, 'Shipped',   '2026-01-12'),
(1002, 'Kabir', 'Mumbai',     780.00, 'Pending',   '2026-01-15'),
(1003, 'Mira',  'Delhi',     1490.00, 'Shipped',   '2026-01-17'),
(1004, 'Asha',  'Bengaluru',  430.00, 'Cancelled', '2026-01-18'),
(1005, 'Dev',   'Pune',       920.00, 'Shipped',   '2026-01-20'),
(1006, 'Leela', 'Chennai',   1120.00, 'Pending',   '2026-01-21');
