
from database import get_connection
from logger import logger


def save_audit_log(
    pipeline_name,
    source_name,
    destination_name,
    total_records,
    successful_records,
    failed_records,
    status,
    error_message=None
):
    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor()

        query = """
            INSERT INTO pipeline_audit_logs (
                pipeline_name,
                source_name,
                destination_name,
                total_records,
                successful_records,
                failed_records,
                status,
                error_message
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """

        values = (
            pipeline_name,
            source_name,
            destination_name,
            total_records,
            successful_records,
            failed_records,
            status,
            error_message
        )

        cursor.execute(query, values)
        connection.commit()

        logger.info(
            "Pipeline audit record saved successfully"
        )

    except Exception:
        if connection:
            connection.rollback()

        logger.exception(
            "Failed to save pipeline audit record"
        )
        raise

    finally:
        if cursor:
            cursor.close()

        if connection:
            connection.close()
