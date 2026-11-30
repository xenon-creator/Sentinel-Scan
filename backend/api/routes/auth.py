from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorDatabase

from backend.core.auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
)
from backend.db.mongodb import get_db
from backend.models.user import (
    UserCreateRequest,
    UserDocument,
    UserLoginRequest,
    TokenResponse,
    UserResponse,
)
from backend.config import settings

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(
    req: UserCreateRequest,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    existing = await db.users.find_one({"email": req.email})
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    user = UserDocument(
        email=req.email,
        hashed_password=hash_password(req.password),
        name=req.name,
    )
    await db.users.insert_one(user.model_dump())

    token = create_access_token(user.user_id, user.email, user.role.value)
    return TokenResponse(
        access_token=token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse(
            user_id=user.user_id,
            email=user.email,
            name=user.name,
            role=user.role,
            is_active=user.is_active,
            created_at=user.created_at,
        ),
    )


@router.post("/login", response_model=TokenResponse)
async def login(
    req: UserLoginRequest,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    user = await db.users.find_one({"email": req.email})
    if not user or not verify_password(req.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"last_login": datetime.utcnow()}},
    )

    token = create_access_token(user["user_id"], user["email"], user["role"])
    return TokenResponse(
        access_token=token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse(
            user_id=user["user_id"],
            email=user["email"],
            name=user.get("name", ""),
            role=user["role"],
            is_active=user["is_active"],
            created_at=user["created_at"],
        ),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        user_id=user["user_id"],
        email=user["email"],
        name=user.get("name", ""),
        role=user["role"],
        is_active=user["is_active"],
        created_at=user["created_at"],
    )
