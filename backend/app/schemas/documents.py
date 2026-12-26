from typing import Literal
import uuid

from pydantic import BaseModel, ConfigDict


class PermissionGrantRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: uuid.UUID
    permission: Literal["READ", "WRITE", "ADMIN"]
