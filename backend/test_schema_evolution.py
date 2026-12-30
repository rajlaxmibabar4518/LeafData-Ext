
import sqlite3

from pipeline.database_loader import load_to_database

# Create an existing table with two columns.
conn = sqlite3.connect("schema_test.db")

conn.execute("""
    CREATE TABLE IF NOT EXISTS restaurants (
        restaurant_id INTEGER,
        name TEXT
    )
""")

conn.execute("""
    INSERT OR IGNORE INTO restaurants
    (restaurant_id, name)
    VALUES (1, 'Food Hub')
""")

conn.commit()
conn.close()

# Incoming data contains a new column: rating.
records = [
    {
        "restaurant_id": 2,
        "name": "Pizza Point",
        "rating": 4.5
    }
]

config = {
    "type": "sqlite",
    "database": "schema_test.db",
    "table": "restaurants"
}

count = load_to_database(
    records,
    config,
    "restaurant_id"
)

print("Records loaded:", count)

# Verify the new column and existing data.
conn = sqlite3.connect("schema_test.db")

columns = [
    row[1]
    for row in conn.execute(
        "PRAGMA table_info(restaurants)"
    ).fetchall()
]

rows = conn.execute(
    "SELECT * FROM restaurants ORDER BY restaurant_id"
).fetchall()

print("Columns:", columns)
print("Records:", rows)

conn.close()
