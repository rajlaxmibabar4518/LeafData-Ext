
import sqlite3

from pipeline.database_loader import load_to_database

config = {
    "type": "sqlite",
    "database": "schema_test.db",
    "table": "restaurants"
}

records = [
    {
        "restaurant_id": 3,
        "name": "New Restaurant",
        "rating": 4.2
    },
    {
        "restaurant_id": 1,
        "name": "Unauthorized Update",
        "rating": 2.0
    }
]

try:
    load_to_database(records, config, "restaurant_id")
except PermissionError:
    print("Duplicate detected. Migration stopped.")

conn = sqlite3.connect("schema_test.db")

rows = conn.execute(
    "SELECT * FROM restaurants ORDER BY restaurant_id"
).fetchall()

print("Final records:", rows)

conn.close()
