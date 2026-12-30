
import sqlite3

from pipeline.database_loader import load_to_database

config = {
    "type": "sqlite",
    "database": "schema_test.db",
    "table": "restaurants"
}

records = [
    {
        "restaurant_id": 1,
        "name": "Updated Food Hub",
        "rating": 4.9
    }
]

count = load_to_database(
    records,
    config,
    "restaurant_id",
    approved=True
)

print("Updated records:", count)

conn = sqlite3.connect("schema_test.db")

result = conn.execute(
    "SELECT * FROM restaurants WHERE restaurant_id = 1"
).fetchone()

print("Updated record:", result)

conn.close()
