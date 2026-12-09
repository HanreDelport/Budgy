import uuid

from sqlalchemy.orm import Session

from app.models import Category, CategoryKind

# (name, kind, color, icon)
DEFAULT_CATEGORIES = [
    ("Groceries", CategoryKind.expense, "#3fbf5f", "shopping-cart"),
    ("Housing", CategoryKind.expense, "#e8590c", "home"),
    ("Transport", CategoryKind.expense, "#4dabf7", "car"),
    ("Utilities", CategoryKind.expense, "#ffd43b", "zap"),
    ("Eating out", CategoryKind.expense, "#ff8a4c", "utensils"),
    ("Entertainment", CategoryKind.expense, "#b197fc", "film"),
    ("Health", CategoryKind.expense, "#f06595", "heart"),
    ("Shopping", CategoryKind.expense, "#66d9e8", "shopping-bag"),
    ("Other expenses", CategoryKind.expense, "#64748b", "tag"),
    ("Salary", CategoryKind.income, "#3fbf5f", "briefcase"),
    ("Freelance", CategoryKind.income, "#6ee08a", "laptop"),
    ("Gifts", CategoryKind.income, "#f783ac", "gift"),
    ("Other income", CategoryKind.income, "#64748b", "tag"),
]


def seed_default_categories(db: Session, user_id: uuid.UUID) -> None:
    """Adds defaults to the session; the caller commits."""
    db.add_all(
        Category(user_id=user_id, name=n, kind=k, color=c, icon=i, is_default=True)
        for n, k, c, i in DEFAULT_CATEGORIES
    )