"""
Subscription routes for user subscription management
"""

import uuid
from datetime import datetime, timedelta

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from models import Subscription, SubscriptionPlan, User, db

subscription_bp = Blueprint("subscription", __name__)


@subscription_bp.route("/plans", methods=["GET"])
@jwt_required()
def get_subscription_plans():
    """Get all active subscription plans"""
    plans = SubscriptionPlan.query.filter_by(is_active=True).all()
    return jsonify({"plans": [plan.to_dict() for plan in plans]}), 200


@subscription_bp.route("/current", methods=["GET"])
@jwt_required()
def get_current_subscription():
    """Get current user's subscription details"""
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)

    if not user:
        return jsonify({"error": "User not found"}), 404

    active_sub = user.get_active_subscription()

    return jsonify(
        {
            "is_premium": user.is_premium,
            "subscription": active_sub.to_dict() if active_sub else None,
            "history": [sub.to_dict() for sub in user.subscriptions],
        }
    ), 200


@subscription_bp.route("/subscribe", methods=["POST"])
@jwt_required()
def subscribe():
    """
    Process subscription payment (dummy payment)
    Expected payload:
    {
        "plan_id": 1,
        "card_number": "4111111111111111",
        "card_expiry": "12/25",
        "card_cvv": "123",
        "card_name": "John Doe"
    }
    """
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)

    if not user:
        return jsonify({"error": "User not found"}), 404

    if user.is_admin:
        return jsonify({"error": "Admin users cannot subscribe"}), 400

    data = request.get_json()

    if not data:
        return jsonify({"error": "No data provided"}), 400

    # Validate required fields
    required_fields = ["plan_id", "card_number", "card_expiry", "card_cvv", "card_name"]
    for field in required_fields:
        if field not in data or not data[field]:
            return jsonify({"error": f"{field} is required"}), 400

    # Validate card number (basic validation)
    card_number = data["card_number"].replace(" ", "").replace("-", "")
    if len(card_number) < 13 or len(card_number) > 19:
        return jsonify({"error": "Invalid card number"}), 400

    # Get the subscription plan
    plan_id = data.get("plan_id")
    plan = SubscriptionPlan.query.get(plan_id)

    if not plan or not plan.is_active:
        return jsonify({"error": "Invalid or inactive subscription plan"}), 400

    # Check if user already has an active subscription
    active_sub = user.get_active_subscription()
    if active_sub:
        # Extend the subscription
        start_date = active_sub.end_date
    else:
        start_date = datetime.utcnow()

    end_date = start_date + timedelta(days=plan.duration_days)

    # Generate dummy transaction ID
    transaction_id = f"TXN_{uuid.uuid4().hex[:12].upper()}"

    # Create subscription record
    subscription = Subscription(
        user_id=user.id,
        plan_id=plan.id,
        start_date=start_date,
        end_date=end_date,
        amount_paid=plan.price,
        payment_method="card",
        card_last_four=card_number[-4:],
        transaction_id=transaction_id,
        is_active=True,
        auto_renew=data.get("auto_renew", False),
    )

    # Update user's premium status
    user.is_premium = True

    db.session.add(subscription)
    db.session.commit()

    return jsonify(
        {
            "message": "Subscription successful!",
            "subscription": subscription.to_dict(),
            "transaction_id": transaction_id,
        }
    ), 201


@subscription_bp.route("/cancel", methods=["POST"])
@jwt_required()
def cancel_subscription():
    """Cancel auto-renewal of subscription"""
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)

    if not user:
        return jsonify({"error": "User not found"}), 404

    active_sub = user.get_active_subscription()
    if not active_sub:
        return jsonify({"error": "No active subscription found"}), 400

    active_sub.auto_renew = False
    db.session.commit()

    return jsonify(
        {
            "message": "Auto-renewal cancelled. Your subscription will remain active until "
            + active_sub.end_date.strftime("%d %b %Y"),
            "subscription": active_sub.to_dict(),
        }
    ), 200
