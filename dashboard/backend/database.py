import sys
from pathlib import Path

# Add project root to path so we can import the shared MongoDB module
_project_root = Path(__file__).resolve().parent.parent.parent
if str(_project_root) not in sys.path:
    sys.path.insert(0, str(_project_root))

from backend.db.mongodb import MongoDB, get_db

__all__ = ["MongoDB", "get_db"]
