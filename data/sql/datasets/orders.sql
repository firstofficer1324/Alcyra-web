-- STRATOCRUX DATA / SQL PRACTICE DATABASE
-- Dialect target: SQLite and PostgreSQL.
-- Run this once in a NEW / EMPTY practice database or schema.
-- It creates five related tables used across Lessons 001-008.
-- If you already created an older orders table, use a fresh database/schema
-- or rename the old table before running this expanded setup script.

CREATE TABLE customers (
    customer_id VARCHAR(10) PRIMARY KEY,
    customer_name VARCHAR(60) NOT NULL,
    city VARCHAR(60) NOT NULL,
    segment VARCHAR(40) NOT NULL
);

CREATE TABLE products (
    product_id VARCHAR(10) PRIMARY KEY,
    product_name VARCHAR(80) NOT NULL,
    category VARCHAR(50) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL
);

CREATE TABLE orders (
    order_id INTEGER PRIMARY KEY,
    customer_id VARCHAR(10) NOT NULL,
    customer VARCHAR(60) NOT NULL,
    city VARCHAR(60) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) NOT NULL,
    order_date DATE NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
);

CREATE TABLE order_items (
    order_item_id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL,
    product_id VARCHAR(10) NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE raw_customer_contacts (
    customer_id_raw VARCHAR(10),
    customer_name_raw VARCHAR(60),
    email_raw VARCHAR(100),
    phone_raw VARCHAR(30),
    city_raw VARCHAR(60)
);

INSERT INTO customers (customer_id, customer_name, city, segment) VALUES
('C001','Asha','Bengaluru','Consumer'),
('C002','Kabir','Mumbai','Small Business'),
('C003','Mira','Delhi','Consumer'),
('C004','Dev','Pune','Small Business'),
('C005','Leela','Chennai','Corporate'),
('C006','Sana','Hyderabad','Consumer');

INSERT INTO products (product_id, product_name, category, unit_price) VALUES
('P101','Laptop stand','Accessories',350.00),
('P102','Docking station','Accessories',550.00),
('P103','Wireless headset','Audio',780.00),
('P104','Mechanical keyboard','Peripherals',1490.00),
('P105','Desk mat','Accessories',430.00),
('P106','Notebook set','Stationery',460.00),
('P107','Webcam','Video',1120.00);

-- The customer and city columns are retained as readable order snapshots for Lessons 001-004.
-- customer_id is the stable relational key used for the JOIN lessons.
INSERT INTO orders (order_id, customer_id, customer, city, amount, status, order_date) VALUES
(1001,'C001','Asha','Bengaluru',1250.00,'Shipped','2026-01-12'),
(1002,'C002','Kabir','Mumbai',780.00,'Pending','2026-01-15'),
(1003,'C003','Mira','Delhi',1490.00,'Shipped','2026-01-17'),
(1004,'C001','Asha','Bengaluru',430.00,'Cancelled','2026-01-18'),
(1005,'C004','Dev','Pune',920.00,'Shipped','2026-01-20'),
(1006,'C005','Leela','Chennai',1120.00,'Pending','2026-01-21');

INSERT INTO order_items (order_item_id, order_id, product_id, quantity, unit_price) VALUES
(1,1001,'P101',2,350.00),
(2,1001,'P102',1,550.00),
(3,1002,'P103',1,780.00),
(4,1003,'P104',1,1490.00),
(5,1004,'P105',1,430.00),
(6,1005,'P106',2,460.00),
(7,1006,'P107',1,1120.00);

INSERT INTO raw_customer_contacts (customer_id_raw, customer_name_raw, email_raw, phone_raw, city_raw) VALUES
(' C001 ',' Asha ',' ASHA@EXAMPLE.COM ','',' Bengaluru '),
('C002','KABIR','kabir@example.com','   ','Mumbai'),
(' C003 ','Mira',NULL,'9876543210',' Delhi '),
('C004','  Dev  ','   ','','Pune'),
('C005','LEELA','leela@example.com ',NULL,'Chennai');
