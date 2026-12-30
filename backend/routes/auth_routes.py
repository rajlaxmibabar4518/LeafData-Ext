
import os
import jwt

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from services.auth_service import (
    register_user,
    authenticate_user
)


router = APIRouter(prefix="/auth", tags=["Authentication"])


# -------------------------------
# Request Models
# -------------------------------

class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("name", "email")
    @classmethod
    def clean_text(cls, value):
        return value.strip()

    @field_validator("email")
    @classmethod
    def validate_email(cls, value):
        if "@" not in value or "." not in value.split("@")[-1]:
            raise ValueError("Enter a valid email address")
        return value.lower()


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value):
        value = value.strip().lower()

        if "@" not in value or "." not in value.split("@")[-1]:
            raise ValueError("Enter a valid email address")

        return value


# -------------------------------
# JWT Token Generation
# -------------------------------

def create_access_token(user):
    secret = os.getenv("JWT_SECRET")

    if not secret:
        raise HTTPException(
            status_code=500,
            detail="JWT secret is not configured"
        )

    payload = {
        "sub": str(user["user_id"]),
        "email": user["email"],
        "exp": datetime.now(timezone.utc) + timedelta(hours=2)
    }

    return jwt.encode(
        payload,
        secret,
        algorithm="HS256"
    )


# -------------------------------
# User Registration
# -------------------------------

@router.post("/register")
def register(request: RegisterRequest):

    try:
        result = register_user(
            request.name,
            request.email,
            request.password
        )

        return result

    except Exception as error:

        # MySQL duplicate email error
        if getattr(error, "errno", None) == 1062:
            raise HTTPException(
                status_code=409,
                detail="Email already registered"
            )

        print("Registration failed:", type(error).__name__)

        raise HTTPException(
            status_code=500,
            detail="Unable to register user"
        )


# -------------------------------
# User Login
# -------------------------------

@router.post("/login")
def login(request: LoginRequest):

    user = authenticate_user(
        request.email,
        request.password
    )

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    token = create_access_token(user)

    return {
        "message": "Login successful",
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }
