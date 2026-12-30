import os
import bcrypt
import mysql.connector

from database import get_connection


def register_user(name, email, password):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        # Hash password before storing it
        password_hash = bcrypt.hashpw(
            password.encode("utf-8"),
            bcrypt.gensalt()
        ).decode("utf-8")

        query = """
            INSERT INTO app_users (name, email, password_hash)
            VALUES (%s, %s, %s)
        """

        cursor.execute(query, (name, email, password_hash))
        connection.commit()

        return {
            "message": "User registered successfully"
        }

    finally:
        cursor.close()
        connection.close()


def authenticate_user(email, password):
    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT user_id, name, email, password_hash
            FROM app_users
            WHERE email = %s
            """,
            (email,)
        )

        user = cursor.fetchone()

        if not user:
            return None

        stored_hash = user["password_hash"].encode("utf-8")

        if not bcrypt.checkpw(
            password.encode("utf-8"),
            stored_hash
        ):
            return None

        return {
            "user_id": user["user_id"],
            "name": user["name"],
            "email": user["email"]
        }

    finally:
        cursor.close()
        connection.close()