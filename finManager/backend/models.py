from datetime import datetime

from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    is_admin = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    investments = db.relationship(
        "Investment", backref="user", lazy=True, cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "is_admin": self.is_admin,
            "created_at": self.created_at.isoformat(),
        }


class MutualFund(db.Model):
    __tablename__ = "mutual_funds"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    category = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    current_nav = db.Column(db.Float, default=0.0)
    is_active = db.Column(db.Boolean, default=True)
    is_risky = db.Column(db.Boolean, default=False)
    risk_comments = db.Column(db.Text, nullable=True)
    risk_marked_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(
        db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    investments = db.relationship("Investment", backref="mutual_fund", lazy=True)
    nav_history = db.relationship(
        "NavHistory", backref="mutual_fund", lazy=True, cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "category": self.category,
            "description": self.description,
            "current_nav": self.current_nav,
            "is_active": self.is_active,
            "is_risky": self.is_risky,
            "risk_comments": self.risk_comments,
            "risk_marked_at": self.risk_marked_at.isoformat()
            if self.risk_marked_at
            else None,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class NavHistory(db.Model):
    """Stores historical NAV data for mutual funds"""

    __tablename__ = "nav_history"

    id = db.Column(db.Integer, primary_key=True)
    mutual_fund_id = db.Column(
        db.Integer, db.ForeignKey("mutual_funds.id"), nullable=False
    )
    nav_date = db.Column(db.Date, nullable=False)
    nav_value = db.Column(db.Float, nullable=False)
    previous_nav = db.Column(
        db.Float, nullable=True
    )  # Store previous NAV for easy comparison
    change_amount = db.Column(db.Float, nullable=True)
    change_percent = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Ensure unique NAV entry per fund per date
    __table_args__ = (
        db.UniqueConstraint("mutual_fund_id", "nav_date", name="unique_fund_nav_date"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "mutual_fund_id": self.mutual_fund_id,
            "mutual_fund_name": self.mutual_fund.name if self.mutual_fund else None,
            "nav_date": self.nav_date.isoformat(),
            "nav_value": self.nav_value,
            "previous_nav": self.previous_nav,
            "change_amount": self.change_amount,
            "change_percent": self.change_percent,
            "created_at": self.created_at.isoformat(),
        }


class Investment(db.Model):
    __tablename__ = "investments"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    mutual_fund_id = db.Column(
        db.Integer, db.ForeignKey("mutual_funds.id"), nullable=False
    )
    purchase_date = db.Column(db.Date, nullable=False)
    nav = db.Column(db.Float, nullable=False)
    units = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "mutual_fund_id": self.mutual_fund_id,
            "mutual_fund_name": self.mutual_fund.name if self.mutual_fund else None,
            "mutual_fund_category": self.mutual_fund.category
            if self.mutual_fund
            else None,
            "current_nav": self.mutual_fund.current_nav if self.mutual_fund else None,
            "is_risky": self.mutual_fund.is_risky if self.mutual_fund else False,
            "risk_comments": self.mutual_fund.risk_comments
            if self.mutual_fund
            else None,
            "purchase_date": self.purchase_date.isoformat(),
            "nav": self.nav,
            "units": self.units,
            "invested_amount": round(self.nav * self.units, 2),
            "current_value": round(self.mutual_fund.current_nav * self.units, 2)
            if self.mutual_fund
            else 0,
            "created_at": self.created_at.isoformat(),
        }
