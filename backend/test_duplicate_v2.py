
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

try:
    load_to_database(records, config, "restaurant_id")
    print("ERROR: Duplicate protection failed")

except PermissionError as e:
    print("Duplicate protection passed:", e)
