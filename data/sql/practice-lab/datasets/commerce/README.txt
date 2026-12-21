COMMERCE DATASET
All rows are original synthetic records generated for StratoCrux learning. No public or third-party dataset was used.
Tables: customers, categories, products, orders, order_items, payments.
Relationships: customers 1-to-many orders; orders 1-to-many order_items; products 1-to-many order_items; categories 1-to-many products; orders 1-to-many payments.
Run setup.sql in a new SQLite database. CSVs mirror the SQL setup data.
