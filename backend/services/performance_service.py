
from database import get_connection
from logger import logger


def save_performance_metrics(
    pipeline_name,
    total_records,
    execution_time_seconds,
    throughput_records_per_second,
    success_rate_percentage,
    memory_before_mb,
    memory_after_mb,
    memory_change_mb
):
    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor()

        query = """
            INSERT INTO pipeline_performance (
                pipeline_name,
                total_records,
                execution_time_seconds,
                throughput_records_per_second,
                success_rate_percentage,
                memory_before_mb,
                memory_after_mb,
                memory_change_mb
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """

        values = (
            pipeline_name,
            total_records,
            execution_time_seconds,
            throughput_records_per_second,
            success_rate_percentage,
            memory_before_mb,
            memory_after_mb,
            memory_change_mb
        )

        cursor.execute(query, values)
        connection.commit()

        logger.info(
            "Performance metrics saved successfully"
        )

    except Exception:
        if connection:
            connection.rollback()

        logger.exception(
            "Failed to save performance metrics"
        )

        raise

    finally:
        if cursor:
            cursor.close()

        if connection:
            connection.close()
