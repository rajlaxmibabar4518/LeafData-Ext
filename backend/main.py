import re
import shutil
from pathlib import Path
from typing import Annotated
import time
import psutil
from datetime import datetime
from fastapi import FastAPI, HTTPException, Depends
from fastapi import UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from pydantic import BaseModel, Field, field_validator

from services.pipeline_ai_service import extract_pipeline_requirements
from auth import verify_jwt_token
from config_validator import get_database_schema as get_selected_database_schema
from pipeline.executor import execute_pipeline
from config_generator import generate_pipeline_config
from config_validator import validate_pipeline_config
from services.groq_service import generate_groq_response

from unstructured.file_extractor import extract_files
from unstructured.file_classifier import classify_files
from unstructured.file_router import route_files
from unstructured.file_storage import transfer_files
from unstructured.metadata_loader import save_file_metadata
from logger import logger
from database import get_connection
# --------------------------------------------------
# FastAPI Application
# --------------------------------------------------

app = FastAPI(title="LeafData-Ext API")

from routes.auth_routes import router as auth_router

app.include_router(auth_router)


# --------------------------------------------------
# Custom OpenAPI Configuration
# --------------------------------------------------

def custom_openapi():

    if app.openapi_schema:
        return app.openapi_schema

    openapi_schema = get_openapi(
        title=app.title,
        version="1.0.0",
        description="LeafData-Ext API",
        routes=app.routes
    )

    # Fix Swagger file-upload schema
    schemas = openapi_schema.get(
        "components", {}
    ).get("schemas", {})

    for schema in schemas.values():

        properties = schema.get("properties", {})

        for property_schema in properties.values():

            if property_schema.get("type") == "array":

                items = property_schema.get("items", {})

                if items.get("contentMediaType") == "application/octet-stream":
                    items.pop("contentMediaType", None)
                    items["format"] = "binary"
                    items["type"] = "string"

    app.openapi_schema = openapi_schema

    return app.openapi_schema


app.openapi = custom_openapi


# --------------------------------------------------
# CORS Configuration
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# Sensitive Credential Detection
# --------------------------------------------------

def contains_sensitive_credentials(message: str) -> bool:

    patterns = [
        r"(?i)(password|passwd)\s*[:=]\s*\S+",
        r"(?i)(api[_-]?key|secret|token)\s*[:=]\s*\S+",
        r"\bAIza[0-9A-Za-z_-]{20,}\b",
        r"\bgsk_[0-9A-Za-z]{20,}\b"
    ]

    return any(
        re.search(pattern, message)
        for pattern in patterns
    )


# --------------------------------------------------
# Common Chatbot Input Validation
# --------------------------------------------------

def validate_chatbot_input(message: str):

    if contains_sensitive_credentials(message):
        raise HTTPException(
            status_code=400,
            detail=(
                "Please do not send passwords, API keys "
                "or secret credentials in chatbot messages."
            )
        )


# --------------------------------------------------
# Home Endpoint
# --------------------------------------------------

@app.get("/")
def home():

    return {
        "message": "LeafData-Ext API is running!"
    }


# --------------------------------------------------
# Database Schema Endpoint
# --------------------------------------------------

class SchemaRequest(BaseModel):
    type: str = Field(..., description="mysql, postgresql, sqlite, mariadb or mongodb")
    database: str
    table: str | None = None
    collection: str | None = None
    connection: dict = Field(default_factory=dict)


@app.get("/schema")
def get_schema():
    """Backward-compatible schema endpoint for the internal MySQL database."""
    try:
        from connectors.mysql_connector import get_database_schema
        schema = get_database_schema()
        return {"database_schema": schema}
    except Exception:
        logger.exception("Internal MySQL schema retrieval failed")
        raise HTTPException(
            status_code=500,
            detail="An internal error occurred while retrieving the database schema."
        )


@app.post("/schema")
def get_selected_schema(
    request: SchemaRequest,
    authenticated: dict = Depends(verify_jwt_token)
):
    """Retrieve schema from the selected migration source database."""
    try:
        source = request.model_dump()
        schema = get_selected_database_schema(source)
        return {"database_schema": schema, "database_type": request.type.lower()}
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception:
        logger.exception("Selected database schema retrieval failed")
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve the selected database schema."
        )


# --------------------------------------------------
# Pipeline Configuration Model
# --------------------------------------------------

class PipelineRequest(BaseModel):
    database: str
    table: str
    key_field: str
    condition_field: str
    operator: str
    condition_value: float
    true_path: str
    false_path: str

    # Migration source selection
    source_type: str = "mysql"
    source_collection: str | None = None
    source_connection: dict = Field(default_factory=dict)

    # Destination selection for each conditional branch
    true_destination_type: str = "mongodb"
    false_destination_type: str = "csv"
    true_destination_database: str = "leafdata"
    false_destination_database: str = "leafdata"
    true_destination_table: str | None = None
    false_destination_table: str | None = None
    true_destination_collection: str | None = None
    false_destination_collection: str | None = None
    true_destination_connection: dict = Field(default_factory=dict)
    false_destination_connection: dict = Field(default_factory=dict)
    pipeline_name: str = "database_migration"


# --------------------------------------------------
# Pipeline Execution Request Model
# --------------------------------------------------

class PipelineRunRequest(BaseModel):
    approve_overwrite: bool = Field(
        default=False,
        description="Allow replacement of existing destination records"
    )

# --------------------------------------------------
# Pipeline Configuration Endpoint
# --------------------------------------------------

@app.post("/pipeline/configure")
def configure_pipeline(
    request: PipelineRequest,
    authenticated: dict = Depends(verify_jwt_token)
):

    try:
        config = generate_pipeline_config(request)

        # The validator raises ValueError for invalid configurations
        # and returns True when validation succeeds.
        validate_pipeline_config(config)

        return {
            "message": (
                "Pipeline configuration created and "
                "validated successfully"
            ),
            "configuration": config
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:
        logger.exception("Pipeline configuration failed.")

        raise HTTPException(
            status_code=500,
            detail=(
                "An internal error occurred while "
                "configuring the pipeline."
            )
        )


# --------------------------------------------------
# Pipeline Execution Endpoint
# --------------------------------------------------

@app.post("/pipeline/run")
def run_pipeline(
    request: PipelineRunRequest,
    authenticated: dict = Depends(verify_jwt_token)
):

    try:
        result = execute_pipeline(
            approve_overwrite=request.approve_overwrite
        )

        return result

    except PermissionError:
        raise HTTPException(
            status_code=409,
            detail=(
                "Existing destination records were found. "
                "Human approval is required before replacement."
            )
        )

    except Exception:
        logger.exception("Pipeline execution failed.")

        raise HTTPException(
            status_code=500,
            detail=(
                "An internal error occurred while "
                "processing the pipeline."
            )
        )

# --------------------------------------------------
# Performance Evaluation Endpoint
# --------------------------------------------------

@app.get("/performance")
def get_performance_history(
    authenticated: dict = Depends(verify_jwt_token)
):
    connection = None
    cursor = None

    try:
        connection = get_connection()

        cursor = connection.cursor(dictionary=True)

        query = """
            SELECT
                performance_id,
                pipeline_name,
                total_records,
                execution_time_seconds,
                throughput_records_per_second,
                success_rate_percentage,
                memory_before_mb,
                memory_after_mb,
                memory_change_mb,
                execution_date
            FROM pipeline_performance
            ORDER BY performance_id DESC
            LIMIT 100
        """

        cursor.execute(query)

        records = cursor.fetchall()

        return {
            "total_executions": len(records),
            "performance_history": records
        }

    except Exception:
        logger.exception(
            "Failed to retrieve performance history"
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve performance metrics."
        )

    finally:
        if cursor:
            cursor.close()

        if connection:
            connection.close()

# --------------------------------------------------
# Chatbot Request Model
# --------------------------------------------------

class ChatRequest(BaseModel):

    message: str = Field(
        ...,
        min_length=1,
        max_length=2000
    )

    @field_validator("message")
    @classmethod
    def validate_message(cls, value):

        value = value.strip()

        if not value:
            raise ValueError(
                "Message cannot be empty."
            )

        return value


# --------------------------------------------------
# AI Chatbot Endpoint
# --------------------------------------------------

@app.post("/chatbot")
def chatbot(
    request: ChatRequest,
    authenticated: dict = Depends(verify_jwt_token)
):

    try:

        validate_chatbot_input(request.message)

        response = generate_groq_response(
            request.message
        )

        return {
            "reply": response
        }

    except HTTPException:
        raise

    except Exception:
        print("Chatbot response generation failed.")

        raise HTTPException(
            status_code=500,
            detail=(
                "Unable to generate an AI response. "
                "Please try again."
            )
        )


# --------------------------------------------------
# AI Pipeline Configuration Preview Endpoint
# --------------------------------------------------


# --------------------------------------------------
# AI Pipeline Configuration Preview Endpoint
# --------------------------------------------------

@app.post("/chatbot/configure-preview")
def configure_preview(
    request: ChatRequest,
    authenticated: dict = Depends(verify_jwt_token)
):
    try:
        validate_chatbot_input(request.message)

        result = extract_pipeline_requirements(
            request.message
        )

        return {
            "message": "Pipeline requirements processed successfully",
            "ready": result["ready"],
            "database": result["database"],
            "configuration": result["configuration"],
            "missing_fields": result["missing_fields"],
            "available_schema": result.get("available_schema")
        }

    except HTTPException:
        raise

    except ValueError as error:
        logger.exception("Pipeline preview validation failed")

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        logger.exception("Pipeline configuration preview failed")

        raise HTTPException(
            status_code=500,
            detail=f"Unable to generate pipeline preview: {str(error)}"
        )



# --------------------------------------------------
# File Upload Configuration
# --------------------------------------------------

UPLOAD_FOLDER = Path(__file__).resolve().parent / "source_files"

MAX_FILE_SIZE = 100 * 1024 * 1024  # 100 MB

ALLOWED_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".gif",
    ".bmp",
    ".webp",
    ".tiff",
    ".mp4",
    ".avi",
    ".mov",
    ".mkv",
    ".wmv",
    ".flv",
    ".webm",
    ".pdf"
}


# --------------------------------------------------
# File Upload Endpoint
# --------------------------------------------------

@app.post("/files/upload")
async def upload_files(
    files: Annotated[list[UploadFile], File()],
    authenticated: bool = Depends(verify_jwt_token)
):

    UPLOAD_FOLDER.mkdir(
        parents=True,
        exist_ok=True
    )

    uploaded_files = []
    rejected_files = []

    try:

        for file in files:

            original_name = Path(
                file.filename or ""
            ).name

            extension = Path(
                original_name
            ).suffix.lower()

            if not original_name:
                rejected_files.append({
                    "file_name": "unknown",
                    "reason": "Invalid filename."
                })
                await file.close()
                continue

            if extension not in ALLOWED_EXTENSIONS:
                rejected_files.append({
                    "file_name": original_name,
                    "reason": "Unsupported file type."
                })
                await file.close()
                continue

            # Create destination BEFORE checking whether it exists
            safe_name = original_name
            destination = UPLOAD_FOLDER / safe_name

            # Prevent overwriting existing files
            if destination.exists():
                rejected_files.append({
                    "file_name": original_name,
                    "reason": "A file with this name already exists."
                })
                await file.close()
                continue

            total_size = 0

            try:

                with destination.open("xb") as output:

                    while True:

                        chunk = await file.read(1024 * 1024)

                        if not chunk:
                            break

                        total_size += len(chunk)

                        if total_size > MAX_FILE_SIZE:
                            raise ValueError(
                                "File exceeds the 100 MB limit."
                            )

                        output.write(chunk)

                uploaded_files.append({
                    "original_name": original_name,
                    "stored_name": safe_name,
                    "size": total_size,
                    "status": "uploaded"
                })

            except Exception as error:

                if destination.exists():
                    destination.unlink()

                rejected_files.append({
                    "file_name": original_name,
                    "reason": str(error)
                })

            finally:
                await file.close()

        return {
            "message": "File upload processing completed.",
            "total_uploaded": len(uploaded_files),
            "total_rejected": len(rejected_files),
            "uploaded_files": uploaded_files,
            "rejected_files": rejected_files
        }

    except Exception as error:

        print(f"File upload processing failed: {error}")

        raise HTTPException(
            status_code=500,
            detail="Unable to process file uploads."
        )


# --------------------------------------------------
# File Migration Request Model
# --------------------------------------------------

class FileMigrationRequest(BaseModel):

    file_names: list[str] = Field(
        ...,
        min_length=1,
        description="Filenames uploaded in the current batch"
    )


# --------------------------------------------------
# Unstructured File Migration Endpoint
# --------------------------------------------------


@app.post("/files/migrate")
def migrate_uploaded_files(
    request: FileMigrationRequest,
    authenticated: bool = Depends(verify_jwt_token)
):
    source_folder = Path(__file__).resolve().parent / "source_files"
    storage_folder = Path(__file__).resolve().parent / "storage"

    process = psutil.Process()
    start_time = time.perf_counter()
    memory_before = process.memory_info().rss / (1024 * 1024)

    try:
        # 1. Validate filenames
        safe_file_names = []

        for file_name in request.file_names:
            safe_name = Path(file_name).name

            if (
                not safe_name
                or safe_name != file_name
                or safe_name in (".", "..")
            ):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid filename supplied."
                )

            safe_file_names.append(safe_name)

        safe_file_names = list(dict.fromkeys(safe_file_names))

        # 2. Extract files
        extracted_files = extract_files(
            source_folder,
            safe_file_names
        )

        if not extracted_files:
            raise HTTPException(
                status_code=400,
                detail="No valid uploaded files found."
            )

        if len(extracted_files) != len(safe_file_names):
            raise HTTPException(
                status_code=400,
                detail="One or more requested files could not be found."
            )

        # 3. Classify files
        classified_files = classify_files(extracted_files)

        # 4. Route files
        routed_files = route_files(
            classified_files,
            storage_folder
        )

        # 5. Transfer files
        transfer_result = transfer_files(routed_files)

        transferred_files = transfer_result["transferred_files"]
        total_transferred = transfer_result["total_transferred"]
        total_failed = transfer_result["total_failed"]

        # 6. Save metadata
        metadata_result = save_file_metadata(transferred_files)

        # 7. Calculate performance metrics
        execution_time = time.perf_counter() - start_time

        memory_after = process.memory_info().rss / (1024 * 1024)

        total_extracted = len(extracted_files)

        throughput = (
            total_transferred / execution_time
            if execution_time > 0
            else 0
        )

        success_rate = (
            (total_transferred / total_extracted) * 100
            if total_extracted > 0
            else 0
        )

        performance_metrics = {
            "execution_time_seconds": round(execution_time, 4),
            "throughput_records_per_second": round(throughput, 2),
            "throughput_files_per_second": round(throughput, 2),
            "success_rate_percentage": round(success_rate, 2),
            "memory_before_mb": round(memory_before, 2),
            "memory_after_mb": round(memory_after, 2),
            "memory_change_mb": round(
                memory_after - memory_before, 2
            )
        }

        # 8. Return migration result
        return {
            "message": "Unstructured file migration completed.",

            "migration_type": "file",
            "source_type": "file",
            "pipeline": "file_migration_pipeline",
            "status": (
                "Completed" if total_failed == 0 else "Partially Completed"
            ),

            "recorded_at": datetime.now().astimezone().isoformat(),

            "total_extracted": total_extracted,
            "total_classified": len(classified_files),
            "total_transferred": total_transferred,
            "total_failed": total_failed,

            "valid_records": total_transferred,
            "invalid_records": total_failed,

            "metadata_saved": metadata_result["total_saved"],
            "database": metadata_result["database"],
            "collection": metadata_result["collection"],

            "destination_type": "File Storage",
            "destination_collection": metadata_result["collection"],

            "branches": {
                "transferred": total_transferred,
                "failed": total_failed
            },

            "transferred_files": [
                {
                    "original_filename": file["original_filename"],
                    "migrated_filename": file["migrated_filename"],
                    "file_type": file["file_type"],
                    "storage_path": file["storage_path"],
                    "status": file["migration_status"]
                }
                for file in transferred_files
            ],

            "failed_files": transfer_result["failed_files"],

            "performance": performance_metrics
        }

    except HTTPException:
        raise

    except Exception as error:
        print(f"Unstructured file migration failed: {error}")

        raise HTTPException(
            status_code=500,
            detail="Unable to complete unstructured file migration."
        )

