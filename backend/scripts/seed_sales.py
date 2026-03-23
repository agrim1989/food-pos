import asyncio
import random
from datetime import datetime, timedelta
from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie, Document
from pydantic import BaseModel, Field
from typing import List, Optional

# Re-declare models for the script
class SaleItem(BaseModel):
    item_id: str
    item_name: str
    variant_id: str
    variant_name: str
    quantity: int
    unit_price: float
    total_price: float

class Sale(Document):
    branch_id: str
    store_id: str
    items: List[SaleItem]
    total_amount: float
    payment_method: str = "cash"
    customer_name: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    class Settings:
        name = "sales"

class Branch(Document):
    store_id: str
    name: str
    class Settings:
        name = "branches"

class Item(Document):
    name: str
    branch_id: str
    class Settings:
        name = "items"

class Variant(Document):
    variant_name: str
    selling_price: float
    item_id: str
    branch_id: str
    class Settings:
        name = "variants"

async def seed_sales():
    client = AsyncIOMotorClient("mongodb://localhost:27017")
    await init_beanie(database=client["food_pos"], document_models=[Sale, Branch, Item, Variant])
    
    print("📊 Fetching branches and items...")
    branches = await Branch.find_all().to_list()
    if not branches:
        print("❌ No branches found. Please seed branches first.")
        return
    
    all_variants = await Variant.find_all().to_list()
    item_map = {str(i.id): i for i in await Item.find_all().to_list()}
    
    if not all_variants:
        print("❌ No variants found. Please seed items and variants first.")
        return

    print(f"🌱 Seeding sales for {len(branches)} branches...")
    
    payment_methods = ["cash", "card", "online"]
    customer_names = ["Rahul", "Anjali", "Siddharth", "Priya", "Amit", "Sneha", "Karan", "Riya", None]
    
    total_new_sales = 0
    
    # Generate sales for the last 30 days
    for day_offset in range(30):
        date = datetime.utcnow() - timedelta(days=day_offset)
        # 10 to 30 sales per day for better scale
        for _ in range(random.randint(10, 30)):
            branch = random.choice(branches)
            branch_id = str(branch.id)
            store_id = branch.store_id
            
            # Filter variants for this branch
            branch_variants = [v for v in all_variants if v.branch_id == branch_id]
            if not branch_variants: continue
            
            # 1 to 5 items per sale
            num_items = random.randint(1, 5)
            sale_items = []
            total_amount = 0
            
            for _ in range(num_items):
                v = random.choice(branch_variants)
                item = item_map.get(v.item_id)
                if not item: continue
                
                qty = random.randint(1, 4)
                unit_price = v.selling_price
                line_total = unit_price * qty
                
                sale_items.append(SaleItem(
                    item_id=v.item_id,
                    item_name=item.name,
                    variant_id=str(v.id),
                    variant_name=v.variant_name,
                    quantity=qty,
                    unit_price=unit_price,
                    total_price=line_total
                ))
                total_amount += line_total
            
            sale = Sale(
                branch_id=branch_id,
                store_id=store_id,
                items=sale_items,
                total_amount=round(total_amount, 2),
                payment_method=random.choice(payment_methods),
                customer_name=random.choice(customer_names),
                created_at=date - timedelta(hours=random.randint(0, 23), minutes=random.randint(0, 59))
            )
            await sale.insert()
            total_new_sales += 1

    print(f"✅ Successfully seeded {total_new_sales} new sales records!")

if __name__ == "__main__":
    asyncio.run(seed_sales())
