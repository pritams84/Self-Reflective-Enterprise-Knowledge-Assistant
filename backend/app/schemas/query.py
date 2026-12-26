import uuid
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class QueryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str = Field(min_length=1, max_length=2000)
    document_ids: Optional[List[uuid.UUID]] = None
    include_sources: bool = True
    allow_web_search: Optional[bool] = None
