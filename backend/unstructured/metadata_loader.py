
import os
from pathlib import Path
from datetime import datetime, timezone

from pymongo import MongoClient
from dotenv import load_dotenv


# Load backend environment variables
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_PATH)


def save_file_metadata(transferred_files):

    mongo_uri = os.getenv("MONGO_URI")

    if not mongo_uri:
        raise ValueError(
            "MongoDB URI is missing in .env."
        )

    client = MongoClient(
        mongo_uri,
        serverSelectionTimeoutMS=5000
    )

    try:

        # Verify MongoDB connection
        client.admin.command("ping")

        db = client["leafdata"]

        collection = db["file_metadata"]

        metadata_records = []

        for file in transferred_files:

            storage_path = Path(file["storage_path"])

            # Get original and migrated filenames
            original_filename = file.get(
                "original_filename",
                file["file_name"]
            )

            migrated_filename = file.get(
                "migrated_filename",
                storage_path.name
            )

            metadata = {

                # Original and migrated filenames
                "original_filename": original_filename,

                "migrated_filename": migrated_filename,

                # File information
                "file_name": original_filename,

                "file_type": file["file_type"],

                "extension": file["extension"],

                "file_size": storage_path.stat().st_size,

                # File locations
                "source_path": file["file_path"],

                "storage_path": str(
                    storage_path.resolve()
                ),

                # Migration information
                "migration_status": file["migration_status"],

                "migration_time": datetime.now(timezone.utc)
            }

            metadata_records.append(metadata)

        # Insert metadata into MongoDB
        if metadata_records:

            result = collection.insert_many(
                metadata_records
            )

            return {
                "total_saved": len(result.inserted_ids),
                "collection": "file_metadata",
                "database": "leafdata"
            }

        return {
            "total_saved": 0,
            "collection": "file_metadata",
            "database": "leafdata"
        }

    finally:

        client.close()
