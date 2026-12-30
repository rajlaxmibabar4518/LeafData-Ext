
import os

from pymongo import MongoClient
from dotenv import load_dotenv


# Load variables from .env
load_dotenv()


def load_to_mongodb(
    data,
    database_name,
    collection_name,
    key_field,
    approved=False
):

    mongo_uri = os.getenv("MONGO_URI")

    if not mongo_uri:
        raise ValueError(
            "MongoDB connection URI is missing. "
            "Please configure MONGO_URI in the .env file."
        )

    client = MongoClient(mongo_uri)

    try:
        db = client[database_name]
        collection = db[collection_name]

        count = 0

        for record in data:

            record_copy = record.copy()
            key_value = record_copy.get(key_field)

            if key_value is None:
                collection.insert_one(record_copy)
                count += 1
                continue

            existing_record = collection.find_one({
                key_field: key_value
            })

            if existing_record:

                if not approved:
                    raise PermissionError(
                        "Existing MongoDB record detected. "
                        "Human approval is required before replacement."
                    )

                collection.replace_one(
                    {key_field: key_value},
                    record_copy
                )

            else:
                collection.insert_one(record_copy)

            count += 1

        return count

    finally:
        client.close()
