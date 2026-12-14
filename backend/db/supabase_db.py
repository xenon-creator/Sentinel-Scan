from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple
from supabase import create_client, Client


def _serialize(obj: Any) -> Any:
    if isinstance(obj, datetime):
        return obj.isoformat()
    if isinstance(obj, Enum):
        return obj.value
    if isinstance(obj, dict):
        return {k: _serialize(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_serialize(v) for v in obj]
    return obj


class SupabaseCursor:
    def __init__(self, table: Any, query_filter: Optional[Dict[str, Any]] = None):
        self._table = table
        self._filter = query_filter or {}
        self._sort: Optional[List[Tuple[str, int]]] = None
        self._skip = 0
        self._limit: Optional[int] = None

    def sort(self, key_or_list: Any, direction: int = 1) -> "SupabaseCursor":
        if isinstance(key_or_list, list):
            self._sort = key_or_list
        else:
            self._sort = [(key_or_list, direction)]
        return self

    def skip(self, n: int) -> "SupabaseCursor":
        self._skip = n
        return self

    def limit(self, n: int) -> "SupabaseCursor":
        self._limit = n
        return self

    def _build_query(self):
        q = self._table.select("*")
        for k, v in self._filter.items():
            if isinstance(v, dict):
                if "$in" in v:
                    q = q.in_(k, v["$in"])
                elif "$gte" in v:
                    q = q.gte(k, _serialize(v["$gte"]))
                elif "$lte" in v:
                    q = q.lte(k, _serialize(v["$lte"]))
                elif "$ne" in v:
                    q = q.neq(k, _serialize(v["$ne"]))
            else:
                q = q.eq(k, _serialize(v))
        if self._sort:
            for field, direction in self._sort:
                q = q.order(field, desc=(direction == -1))
        if self._limit is not None:
            end = self._skip + self._limit - 1
            q = q.range(self._skip, end)
        elif self._skip:
            q = q.range(self._skip, self._skip + 999)
        return q

    async def to_list(self, length: Optional[int] = None) -> List[Dict[str, Any]]:
        if length is not None and self._limit is None:
            self._limit = length
        res = self._build_query().execute()
        return res.data or []


class SupabaseCollection:
    def __init__(self, client: Client, name: str):
        self._client = client
        self._name = name

    def _table(self):
        return self._client.table(self._name)

    async def find_one(self, query_filter: Optional[Dict[str, Any]] = None, *args, **kwargs) -> Optional[Dict[str, Any]]:
        cursor = SupabaseCursor(self._table(), query_filter).limit(1)
        rows = await cursor.to_list(1)
        return rows[0] if rows else None

    def find(self, query_filter: Optional[Dict[str, Any]] = None, *args, **kwargs) -> SupabaseCursor:
        return SupabaseCursor(self._table(), query_filter)

    async def insert_one(self, document: Dict[str, Any]) -> Any:
        data = _serialize(document)
        data.pop("_id", None)
        res = self._table().insert(data).execute()
        return res

    async def update_one(self, query_filter: Dict[str, Any], update: Dict[str, Any], upsert: bool = False) -> Any:
        fields = _serialize(update.get("$set", update))
        q = self._table().update(fields)
        for k, v in query_filter.items():
            q = q.eq(k, _serialize(v))
        res = q.execute()
        if upsert and not res.data:
            merged = {**_serialize(query_filter), **fields}
            merged.pop("_id", None)
            return self._table().insert(merged).execute()
        return res

    async def delete_one(self, query_filter: Dict[str, Any]) -> Any:
        q = self._table().delete()
        for k, v in query_filter.items():
            q = q.eq(k, _serialize(v))
        return q.execute()

    async def delete_many(self, query_filter: Dict[str, Any]) -> Any:
        return await self.delete_one(query_filter)

    async def count_documents(self, query_filter: Optional[Dict[str, Any]] = None) -> int:
        q = self._table().select("*", count="exact")
        for k, v in (query_filter or {}).items():
            q = q.eq(k, _serialize(v))
        res = q.limit(1).execute()
        return res.count or 0

    async def create_index(self, *args, **kwargs) -> None:
        return None


class SupabaseDatabase:
    def __init__(self, url: str, key: str):
        self.client: Client = create_client(url, key)
        self.users = SupabaseCollection(self.client, "users")
        self.scans = SupabaseCollection(self.client, "scans")
        self.assets = SupabaseCollection(self.client, "assets")
        self.findings = SupabaseCollection(self.client, "findings")
        self.threat_intel = SupabaseCollection(self.client, "threat_intel")

    def __getitem__(self, name: str) -> SupabaseCollection:
        return SupabaseCollection(self.client, name)
