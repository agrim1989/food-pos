from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie
from app.core.config import settings
from app.models.store import Store
from app.models.branch import Branch
from app.models.user import User
from app.models.item import Item
from app.models.variant import Variant
from app.models.audit_log import AuditLog
from app.models.sale import Sale


async def init_db() -> None:
    client = AsyncIOMotorClient(settings.MONGODB_URI)
    await init_beanie(
        database=client[settings.MONGODB_DB],
        document_models=[Store, Branch, User, Item, Variant, AuditLog, Sale],
    )
    print(f"✅  Connected to MongoDB › {settings.MONGODB_DB}")
