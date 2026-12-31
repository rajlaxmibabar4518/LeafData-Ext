
import json
import os
import time

from pathlib import Path
from decimal import Decimal

import psutil

from logger import logger
from datetime import datetime
from pipeline.extractor import extract_data
from pipeline.transformer import transform_data
from pipeline.validator import validate_data
from pipeline.router import route_data
from pipeline.database_loader import load_to_database
from pipeline.csv_loader import load_to_csv
from pipeline.error_loader import load_errors

from services.audit_service import save_audit_log
from services.performance_service import save_performance_metrics



# -------------------------------------------------
# Convert Decimal values to normal Python float
# -------------------------------------------------
def convert_decimal(obj):

    if isinstance(obj, Decimal):
        return float(obj)

    elif isinstance(obj, dict):
        return {
            key: convert_decimal(value)
            for key, value in obj.items()
        }

    elif isinstance(obj, list):
        return [
            convert_decimal(value)
            for value in obj
        ]

    return obj


# -------------------------------------------------
# Remove sensitive fields
# -------------------------------------------------
def remove_sensitive_fields(data, excluded_fields):

    cleaned_data = []

    excluded_fields = {
        field.strip().lower()
        for field in excluded_fields
    }

    for record in data:

        cleaned_record = {
            key: value
            for key, value in record.items()
            if str(key).strip().lower() not in excluded_fields
        }

        cleaned_data.append(cleaned_record)

    return cleaned_data


# -------------------------------------------------
# Load pipeline configuration
# -------------------------------------------------
def load_config():

    project_root = Path(__file__).resolve().parents[1]

    config_path = (
        project_root
        / "configs"
        / "pipeline_config.json"
    )

    if not config_path.exists():
        raise FileNotFoundError(
            "Pipeline configuration file not found"
        )

    with open(config_path, "r", encoding="utf-8") as file:
        return json.load(file)


# -------------------------------------------------
# Save audit information safely
# -------------------------------------------------
def record_audit(
    pipeline_name,
    source_name,
    destination_name,
    total_records,
    successful_records,
    failed_records,
    status,
    error_message=None
):

    try:

        save_audit_log(
            pipeline_name=pipeline_name,
            source_name=source_name,
            destination_name=destination_name,
            total_records=total_records,
            successful_records=successful_records,
            failed_records=failed_records,
            status=status,
            error_message=error_message
        )

    except Exception:

        logger.exception(
            "Unable to save pipeline audit information"
        )


# -------------------------------------------------
# Resolve destination configuration
# -------------------------------------------------
def get_destination_config(config, branch_name, destination):

    # New format: destination configuration is directly
    # provided for each branch.
    if isinstance(destination, dict):

        destination_config = destination.copy()

    else:

        destination_type = str(destination).lower()

        # Alternative new format:
        # destination_configs -> branch name -> config
        branch_configs = config.get(
            "destination_configs", {}
        )

        if branch_name in branch_configs:

            destination_config = branch_configs[
                branch_name
            ].copy()

        # Backward compatibility:
        # Old format uses mongodb and csv configuration.
        else:

            destination_config = config.get(
                destination_type, {}
            ).copy()

        destination_config["type"] = destination_type

    if not destination_config.get("type"):
        raise ValueError(
            f"Destination type missing for branch '{branch_name}'"
        )

    return destination_config


# -------------------------------------------------
# Execute complete pipeline
# -------------------------------------------------
def execute_pipeline(approve_overwrite=False):

    # Start performance monitoring
    start_time = time.perf_counter()
    migration_date = datetime.now().astimezone().isoformat(timespec="seconds")

    process = psutil.Process(os.getpid())

    memory_before = (
        process.memory_info().rss / (1024 * 1024)
    )

    logger.info("Pipeline execution started")

    # Track audit information
    config = {}
    source = {}
    table_name = None
    source_type = "Unknown"

    pipeline_name = "Unknown"

    total_extracted = 0
    successful_records = 0
    failed_records = 0

    loaded_results = {}

    try:

        # -------------------------------------------------
        # 1. Load configuration
        # -------------------------------------------------
        config = load_config()

        pipeline_name = config["pipeline_name"]

        logger.info(
            f"Pipeline: {pipeline_name}"
        )

        # -------------------------------------------------
        # 2. Extract data from selected source database
        # -------------------------------------------------
        source = config["source"]

        source_type = source.get(
            "type", ""
        ).lower()

        if not source_type:
            raise ValueError(
                "Source database type is missing."
            )

        table_name = (
            source.get("collection")
            if source_type == "mongodb"
            else source.get("table")
        )

        if not table_name:
            raise ValueError(
                "Source table or collection is missing."
            )

        # Pass the complete source configuration.
        data = extract_data(source)

        data = convert_decimal(data)

        total_extracted = len(data)

        logger.info(
            f"Extracted {total_extracted} records "
            f"from {source_type}.{table_name}"
        )

        # -------------------------------------------------
        # 3. Remove sensitive fields
        # -------------------------------------------------
        excluded_fields = config.get(
            "excluded_fields", []
        )

        data = remove_sensitive_fields(
            data,
            excluded_fields
        )

        logger.info("Sensitive fields excluded")

        # -------------------------------------------------
        # 4. Transform data
        # -------------------------------------------------
        transformations = config.get(
            "transformations", []
        )

        transformed_data = transform_data(
            data,
            transformations
        )

        transformed_data = convert_decimal(
            transformed_data
        )

        # -------------------------------------------------
        # 5. Validate data
        # -------------------------------------------------
        validation_rules = config.get(
            "validation", []
        )

        valid_data, invalid_data = validate_data(
            transformed_data,
            validation_rules
        )

        valid_data = convert_decimal(valid_data)
        invalid_data = convert_decimal(invalid_data)

        failed_records = len(invalid_data)

        logger.info(
            f"Validation completed: "
            f"{len(valid_data)} valid, "
            f"{len(invalid_data)} invalid records"
        )

        # -------------------------------------------------
        # 6. Conditional branching
        # -------------------------------------------------
        condition = config["condition"]

        branches = route_data(
            valid_data,
            condition
        )

        branches = convert_decimal(branches)

        for branch_name, branch_data in branches.items():

            logger.info(
                f"Branch '{branch_name}': "
                f"{len(branch_data)} records"
            )

        # -------------------------------------------------
        # 7. Load branches into selected destinations
        # -------------------------------------------------
        destinations = config.get(
            "destinations", {}
        )

        project_root = Path(__file__).resolve().parents[2]

        for branch_name, branch_data in branches.items():

            destination = destinations.get(branch_name)

            if destination is None:
                raise ValueError(
                    f"No destination configured for branch "
                    f"'{branch_name}'"
                )

            # Resolve destination configuration.
            destination_config = get_destination_config(
                config,
                branch_name,
                destination
            )

            destination_type = destination_config[
                "type"
            ].lower()

            # -----------------------------------------
            # CSV destination
            # -----------------------------------------
            if destination_type == "csv":

                csv_path = (
                    destination_config.get("path")
                    or destination_config.get(branch_name)
                )

                if not csv_path:
                    raise ValueError(
                        f"CSV path missing for branch '{branch_name}'"
                    )

                file_path = project_root / csv_path

                count = load_to_csv(
                    convert_decimal(branch_data),
                    str(file_path)
                )

            # -----------------------------------------
            # Database destinations
            # -----------------------------------------
            elif destination_type in [
                "mysql",
                "postgresql",
                "sqlite",
                "mariadb",
                "mongodb"
            ]:

                count = load_to_database(
                    convert_decimal(branch_data),
                    destination_config,
                    source.get("key_field"),
                    approved=approve_overwrite
                )

            else:

                raise ValueError(
                    f"Unsupported destination type: "
                    f"{destination_type}"
                )

            loaded_results[branch_name] = {
                "destination": destination_type,
                "database": (
                    destination_config.get("database")
                    or destination_config.get("database_name")
                    or destination_config.get("db_name")
                ),
                "table": destination_config.get("table"),
                "collection": destination_config.get("collection"),
                "path": destination_config.get("path"),
                "count": count
            }

            logger.info(
                f"Loaded {count} records from branch "
                f"'{branch_name}' to {destination_type}"
            )

            # Update count after each successfully loaded branch.
            successful_records = sum(
                result["count"]
                for result in loaded_results.values()
            )

        # -------------------------------------------------
        # 8. Load invalid records to error CSV
        # -------------------------------------------------
        error_csv = config.get(
            "error_csv", "output/errors.csv"
        )

        error_path = project_root / error_csv

        error_count = load_errors(
            convert_decimal(invalid_data),
            str(error_path)
        )

        logger.info(
            f"Loaded {error_count} invalid records "
            f"to error CSV"
        )

        # -------------------------------------------------
        # 9. Calculate audit information
        # -------------------------------------------------
        destination_names = sorted({
            result["destination"]
            for result in loaded_results.values()
        })

        destination_name = ", ".join(
            destination_names
        )

        source_name = f"{source_type}.{table_name}"

        # -------------------------------------------------
        # 10. Save successful audit record
        # -------------------------------------------------
        record_audit(
            pipeline_name=pipeline_name,
            source_name=source_name,
            destination_name=destination_name,
            total_records=total_extracted,
            successful_records=successful_records,
            failed_records=failed_records,
            status="SUCCESS"
        )

        logger.info(
            f"Pipeline completed successfully. "
            f"Total: {total_extracted}, "
            f"Valid: {len(valid_data)}, "
            f"Invalid: {len(invalid_data)}"
        )

        # -------------------------------------------------
        # 11. Calculate performance metrics
        # -------------------------------------------------
        execution_time = time.perf_counter() - start_time

        memory_after = (
            process.memory_info().rss / (1024 * 1024)
        )

        memory_used = memory_after - memory_before

        throughput = (
            total_extracted / execution_time
            if execution_time > 0
            else 0
        )

        success_rate = (
            (successful_records / total_extracted) * 100
            if (total_extracted - failed_records) > 0
            else 0
        )

        performance_metrics = {
            "execution_time_seconds": round(
                execution_time, 4
            ),
            "throughput_records_per_second": round(
                throughput, 2
            ),
            "success_rate_percentage": round(
                success_rate, 2
            ),
            "memory_before_mb": round(
                memory_before, 2
            ),
            "memory_after_mb": round(
                memory_after, 2
            ),
            "memory_change_mb": round(
                memory_used, 2
            )
        }

        logger.info(
            f"Performance metrics: {performance_metrics}"
        )

        # Internal MySQL performance storage remains unchanged.
        save_performance_metrics(
            pipeline_name=pipeline_name,
            total_records=total_extracted,
            execution_time_seconds=performance_metrics[
                "execution_time_seconds"
            ],
            throughput_records_per_second=performance_metrics[
                "throughput_records_per_second"
            ],
            success_rate_percentage=performance_metrics[
                "success_rate_percentage"
            ],
            memory_before_mb=performance_metrics[
                "memory_before_mb"
            ],
            memory_after_mb=performance_metrics[
                "memory_after_mb"
            ],
            memory_change_mb=performance_metrics[
                "memory_change_mb"
            ]
        )

        # -------------------------------------------------
        # 12. Return pipeline result
        # -------------------------------------------------
        return {
            "pipeline": pipeline_name,

            "migration_date": migration_date,

            "source_database": source_type,

            "source_table": table_name,

            "source_details": {
                "type": source_type,
                "database": source.get("database"),
                "table": source.get("table"),
                "collection": source.get("collection"),
                "key_field": source.get("key_field")
            },

            "total_extracted": total_extracted,

            "valid_records": len(valid_data),

            "invalid_records": len(invalid_data),

            "branches": {
                key: len(value)
                for key, value in branches.items()
            },

            "loaded": loaded_results,

            "invalid_loaded": error_count,

            "performance": performance_metrics
        }

    except Exception as error:

        logger.exception(
            "Pipeline execution failed"
        )

        # -------------------------------------------------
        # Log performance information for failed execution
        # -------------------------------------------------
        execution_time = time.perf_counter() - start_time

        memory_after = (
            process.memory_info().rss / (1024 * 1024)
        )

        logger.info(
            "Failed pipeline performance: "
            f"Execution time: {execution_time:.4f} seconds, "
            f"Memory change: "
            f"{memory_after - memory_before:.2f} MB"
        )

        # -------------------------------------------------
        # 13. Save failed execution information
        # -------------------------------------------------
        destination_names = sorted({
            result["destination"]
            for result in loaded_results.values()
        })

        source_name = (
            f"{source_type}.{table_name}"
            if table_name
            else source_type
        )

        record_audit(
            pipeline_name=pipeline_name,
            source_name=source_name,
            destination_name=", ".join(destination_names),
            total_records=total_extracted,
            successful_records=successful_records,
            failed_records=max(
                failed_records,
                total_extracted - successful_records
            ),
            status="FAILED",
            error_message=type(error).__name__
        )

        raise
