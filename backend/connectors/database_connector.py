import os
import sqlite3

import mysql.connector
import psycopg
import mariadb

from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()


def get_database_connection(db_type, database=None, connection_details=None):
    """
    Create connections for user-selected migration databases.

    Migration credentials are read from environment variables.
    Internal application database credentials are kept separate.
    """

    connection_details = connection_details or {}
    db_type = db_type.lower().strip()

    # -------------------------------------------------
    # MySQL - Migration connection
    # -------------------------------------------------
    if db_type == "mysql":
        return mysql.connector.connect(
            host=connection_details.get(
                "host", os.getenv("MIGRATION_MYSQL_HOST", "localhost")
            ),
            port=int(connection_details.get(
                "port", os.getenv("MIGRATION_MYSQL_PORT", "3306")
            )),
            user=connection_details.get(
                "user", os.getenv("MIGRATION_MYSQL_USER")
            ),
            password=os.getenv("MIGRATION_MYSQL_PASSWORD"),
            database=database
        )

    # -------------------------------------------------
    # PostgreSQL - Migration connection
    # -------------------------------------------------
    elif db_type == "postgresql":
        return psycopg.connect(
            host=connection_details.get(
                "host", os.getenv("MIGRATION_POSTGRES_HOST", "localhost")
            ),
            port=int(connection_details.get(
                "port", os.getenv("MIGRATION_POSTGRES_PORT", "5432")
            )),
            user=connection_details.get(
                "user", os.getenv("MIGRATION_POSTGRES_USER")
            ),
            password=os.getenv("MIGRATION_POSTGRES_PASSWORD"),
            dbname=database
        )

    # -------------------------------------------------
    # MariaDB - Migration connection
    # -------------------------------------------------
    elif db_type == "mariadb":
        return mariadb.connect(
            host=connection_details.get(
                "host", os.getenv("MIGRATION_MARIADB_HOST", "localhost")
            ),
            port=int(connection_details.get(
                "port", os.getenv("MIGRATION_MARIADB_PORT", "3306")
            )),
            user=connection_details.get(
                "user", os.getenv("MIGRATION_MARIADB_USER")
            ),
            password=os.getenv("MIGRATION_MARIADB_PASSWORD"),
            database=database
        )

    # -------------------------------------------------
    # SQLite
    # -------------------------------------------------
    elif db_type == "sqlite":
        db_path = database or connection_details.get("database")

        if not db_path:
            raise ValueError("SQLite database file path is required.")

        return sqlite3.connect(db_path)

    # -------------------------------------------------
    # MongoDB - Migration connection
    # -------------------------------------------------
    elif db_type == "mongodb":
        mongo_uri = os.getenv("MIGRATION_MONGO_URI")

        if not mongo_uri:
            raise ValueError(
                "MIGRATION_MONGO_URI is missing from backend .env."
            )

        if not database:
            raise ValueError("MongoDB database name is required.")

        client = MongoClient(mongo_uri)
        return client[database]

    else:
        raise ValueError(
            f"Unsupported database type: {db_type}"
        )
