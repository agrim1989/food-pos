"""
seeder.py — Idempotent seed. Runs on every startup, skips if users exist.
Creates: 1 Store → 2 Branches → 5 Users → 12 Items → 30+ Variants
"""
import traceback
from datetime import datetime
from app.models.sale import Sale
from app.models.store import Store
from app.models.branch import Branch
from app.models.user import User
from app.models.item import Item
from app.models.variant import Variant, VariantProperty
from app.core.security import hash_password


async def seed_if_empty() -> None:
    try:
        # Check if basic data exists
        user_count = await User.count()
        if user_count == 0:
            print("🌱  Seeding basic collections (Store, Users, Items)...")
            await _do_seed_core()
        else:
            print("⏭️  Base data already present")

        # Check specifically for sales to ensure dashboard is alive
        sale_count = await Sale.count()
        if sale_count == 0:
            print("📊  Sales collection empty — seeding 15 days of transactions...")
            await seed_sales_data(days=15)
        else:
            print(f"📊  Found {sale_count} existing sales — skipping demo transactions")

    except Exception as e:
        print(f"⚠️  Seeder error (non-fatal, app continues): {e}")
        traceback.print_exc()


async def _do_seed_core() -> None:
    print("🏠  Seeding Store and Branches...")

    # ── Store ──────────────────────────────────────────────────────────────────
    store = Store(
        name="Burger Republic",
        owner_name="Raj Kapoor",
        email="raj@burgerrepublic.in",
        phone="+91-98100-00001",
        address="42 MG Road, Bengaluru, Karnataka 560001",
    )
    await store.insert()
    sid = str(store.id)

    # ── Branches — insert one-by-one so .id is populated on each object ────────
    branch_k = Branch(store_id=sid, name="Koramangala",
                      address="80 Feet Road, Koramangala 4th Block",
                      city="Bengaluru", phone="+91-98100-00002",
                      manager_name="Priya Nair")
    branch_i = Branch(store_id=sid, name="Indiranagar",
                      address="100 Feet Road, Indiranagar",
                      city="Bengaluru", phone="+91-98100-00003",
                      manager_name="Arjun Mehta")
    await branch_k.insert()
    await branch_i.insert()
    bid_k = str(branch_k.id)
    bid_i = str(branch_i.id)

    # ── Users — insert one-by-one so .id is populated ─────────────────────────
    print("👥  Seeding Users...")
    users_data = [
        dict(username="admin", full_name="Admin User",    email="admin@burgerrepublic.in", role="admin",   store_id=sid, allowed_branch_ids=[]),
        dict(username="john",  full_name="John Doe",      email="john@burgerrepublic.in",  role="manager", store_id=sid, allowed_branch_ids=[bid_k]),
        dict(username="sarah", full_name="Sarah Kim",     email="sarah@burgerrepublic.in", role="manager", store_id=sid, allowed_branch_ids=[bid_i]),
        dict(username="ravi",  full_name="Ravi Sharma",   email="ravi@burgerrepublic.in",  role="staff",   store_id=sid, allowed_branch_ids=[bid_k]),
        dict(username="meera", full_name="Meera Patel",   email="meera@burgerrepublic.in", role="staff",   store_id=sid, allowed_branch_ids=[bid_i]),
    ]
    for ud in users_data:
        u = User(hashed_password=hash_password("password"), **ud)
        await u.insert()

    # ── Items + Variants ───────────────────────────────────────────────────────
    print("📦  Seeding Catalogue (Items & Variants)...")
    catalogue = [
        # ── Koramangala ─────────────────────────────────────────────────────────
        dict(name="Chicken Burger",   brand="Burger Republic", cat="Burgers",   code="BR-CB-001", bid=bid_k, variants=[
            dict(n="Regular", sell=149, cost=65,  qty=80,  props=[("Size","Regular"),("Spice Level","Medium")]),
            dict(n="Large",   sell=199, cost=85,  qty=60,  props=[("Size","Large"),  ("Spice Level","Medium")]),
            dict(n="XL",      sell=249, cost=105, qty=40,  props=[("Size","XL"),     ("Spice Level","Hot")]),
        ]),
        dict(name="Paneer Burger",    brand="Burger Republic", cat="Burgers",   code="BR-PB-001", bid=bid_k, variants=[
            dict(n="Regular", sell=129, cost=55,  qty=70,  props=[("Size","Regular"),("Spice Level","Mild")]),
            dict(n="Large",   sell=169, cost=70,  qty=50,  props=[("Size","Large"),  ("Spice Level","Medium")]),
        ]),
        dict(name="Classic Fries",    brand="Burger Republic", cat="Sides",     code="BR-CF-001", bid=bid_k, variants=[
            dict(n="Small",  sell=69,  cost=20,  qty=120, props=[("Size","Small")]),
            dict(n="Medium", sell=99,  cost=30,  qty=100, props=[("Size","Medium")]),
            dict(n="Large",  sell=129, cost=40,  qty=80,  props=[("Size","Large")]),
        ]),
        dict(name="Loaded Fries",     brand="Burger Republic", cat="Sides",     code="BR-LF-001", bid=bid_k, variants=[
            dict(n="Cheese",    sell=149, cost=55, qty=60, props=[("Topping","Cheese")]),
            dict(n="Peri Peri", sell=159, cost=58, qty=50, props=[("Topping","Peri Peri"),("Spice Level","Hot")]),
        ]),
        dict(name="Chocolate Shake",  brand="Burger Republic", cat="Beverages", code="BR-CS-001", bid=bid_k, variants=[
            dict(n="Regular", sell=129, cost=40, qty=50, props=[("Size","Regular"),("Flavour","Chocolate")]),
            dict(n="Large",   sell=169, cost=55, qty=30, props=[("Size","Large"),  ("Flavour","Chocolate")]),
        ]),
        dict(name="Mango Shake",      brand="Burger Republic", cat="Beverages", code="BR-MS-001", bid=bid_k, variants=[
            dict(n="Regular", sell=119, cost=38, qty=45, props=[("Size","Regular"),("Flavour","Mango")]),
            dict(n="Large",   sell=159, cost=50, qty=25, props=[("Size","Large"),  ("Flavour","Mango")]),
        ]),
        # ── Indiranagar ─────────────────────────────────────────────────────────
        dict(name="BBQ Chicken Burger",   brand="Burger Republic", cat="Burgers",   code="BR-BBQ-001", bid=bid_i, variants=[
            dict(n="Single", sell=179, cost=80,  qty=60, props=[("Size","Single"),("Sauce","BBQ")]),
            dict(n="Double", sell=249, cost=115, qty=40, props=[("Size","Double"),("Sauce","BBQ")]),
        ]),
        dict(name="Veggie Delight Burger",brand="Burger Republic", cat="Burgers",   code="BR-VD-001",  bid=bid_i, variants=[
            dict(n="Regular", sell=119, cost=48, qty=70, props=[("Size","Regular"),("Spice Level","Mild")]),
            dict(n="Large",   sell=159, cost=65, qty=50, props=[("Size","Large"),  ("Spice Level","Medium")]),
        ]),
        dict(name="Onion Rings",          brand="Burger Republic", cat="Sides",     code="BR-OR-001",  bid=bid_i, variants=[
            dict(n="Regular", sell=89,  cost=28, qty=80, props=[("Size","Regular")]),
            dict(n="Large",   sell=119, cost=38, qty=60, props=[("Size","Large")]),
        ]),
        dict(name="Coleslaw",             brand="Burger Republic", cat="Sides",     code="BR-CL-001",  bid=bid_i, variants=[
            dict(n="Small",  sell=59, cost=15, qty=100, props=[("Size","Small")]),
            dict(n="Medium", sell=89, cost=22, qty=80,  props=[("Size","Medium")]),
        ]),
        dict(name="Cold Coffee",          brand="Burger Republic", cat="Beverages", code="BR-CC-001",  bid=bid_i, variants=[
            dict(n="Regular", sell=109, cost=35, qty=55, props=[("Size","Regular"),("Flavour","Coffee")]),
            dict(n="Large",   sell=149, cost=48, qty=35, props=[("Size","Large"),  ("Flavour","Coffee")]),
        ]),
        dict(name="Strawberry Shake",     brand="Burger Republic", cat="Beverages", code="BR-SS-001",  bid=bid_i, variants=[
            dict(n="Regular", sell=119, cost=40, qty=40, props=[("Size","Regular"),("Flavour","Strawberry")]),
            dict(n="Large",   sell=159, cost=52, qty=20, props=[("Size","Large"),  ("Flavour","Strawberry")]),
        ]),
    ]

    for entry in catalogue:
        item = Item(name=entry["name"], brand=entry["brand"], category=entry["cat"],
                    product_code=entry["code"], branch_id=entry["bid"])
        await item.insert()
        item_id = str(item.id)
        for v in entry["variants"]:
            variant = Variant(
                variant_name=v["n"],
                selling_price=v["sell"],
                cost_price=v["cost"],
                quantity=v["qty"],
                properties=[VariantProperty(key=k, value=val) for k, val in v["props"]],
                item_id=item_id,
                branch_id=entry["bid"],
            )
            await variant.insert()

    print(f"✅  Done seeding core data.")
    print(f"   Login: admin / john / sarah / ravi / meera  (password: password)")


async def seed_sales_data(days: int = 15) -> None:
    from app.models.sale import Sale, SaleItem
    from app.models.branch import Branch
    from app.models.item import Item
    from app.models.variant import Variant
    from app.models.store import Store
    from app.models.user import User
    import random
    from datetime import timedelta, datetime

    all_variants = await Variant.find_all().to_list()
    item_map = {str(i.id): i for i in await Item.find_all().to_list()}
    branches = await Branch.find_all().to_list()
    stores = await Store.find_all().to_list()
    users = await User.find_all().to_list()
    store_map = {str(s.id): s.name for s in stores}
    
    if not branches or not all_variants or not users:
        print("⚠️  Cannot seed sales: Missing branches, variants, or users.")
        return

    # Use actual users for sales tracking
    staff_users = [u for u in users if u.role in ["staff", "manager"]]
    if not staff_users:
        staff_users = users # fallback to admin if somehow no staff

    for day_offset in range(days):
        date = datetime.utcnow() - timedelta(days=day_offset)
        # 5 to 15 sales per day
        for _ in range(random.randint(5, 15)):
            branch = random.choice(branches)
            branch_id = str(branch.id)
            sid = branch.store_id
            
            # Match user to branch if possible, else pick random
            branch_staff = [u for u in staff_users if branch_id in u.allowed_branch_ids]
            u = random.choice(branch_staff) if branch_staff else random.choice(staff_users)
            
            # Filter variants for this branch
            branch_variants = [v for v in all_variants if v.branch_id == branch_id]
            if not branch_variants: continue
            
            # 1 to 4 items per sale
            num_items = random.randint(1, 4)
            sale_items = []
            total_amount = 0
            
            for _ in range(num_items):
                v = random.choice(branch_variants)
                item = item_map.get(v.item_id)
                if not item: continue
                qty = random.randint(1, 3)
                unit_price = v.selling_price
                line_total = unit_price * qty
                sale_items.append(SaleItem(
                    item_id=v.item_id,
                    item_name=item.name,
                    item_category=item.category,
                    variant_id=str(v.id),
                    variant_name=v.variant_name,
                    quantity=qty,
                    unit_price=unit_price,
                    total_price=line_total
                ))
                total_amount += line_total
            
            sale = Sale(
                branch_id=branch_id,
                branch_name=branch.name,
                store_id=sid,
                store_name=store_map.get(sid),
                items=sale_items,
                total_amount=round(total_amount, 2),
                payment_method=random.choice(["cash", "card", "online"]),
                user_id=str(u.id),
                user_name=u.full_name,
                created_at=date - timedelta(hours=random.randint(0, 23), minutes=random.randint(0, 59))
            )
            await sale.insert()

    print(f"✅  Seeded {days} days of transactions assigned to {len(staff_users)} users.")


if __name__ == "__main__":
    import asyncio
    from app.db.database import init_db
    async def main():
        await init_db()
        await seed_sales_data(days=60)
    asyncio.run(main())
