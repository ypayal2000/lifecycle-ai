
from pydantic import BaseModel, EmailStr, Field, ConfigDict


class LoginRequest(BaseModel):

    email: EmailStr

    password: str = Field(
        min_length=1,
        max_length=128,
    )


class TokenResponse(BaseModel):

    access_token: str

    token_type: str = "bearer"

    expires_in: int


class CurrentUserResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    email: EmailStr

    role: str

    employee_id: int | None

    is_active: bool
