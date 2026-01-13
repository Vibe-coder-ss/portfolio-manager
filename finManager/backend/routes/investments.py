import csv
import io
from datetime import datetime
from functools import wraps

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required
from models import Investment, MutualFund, User, db

investments_bp = Blueprint("investments", __name__)


def user_only(fn):
    """Decorator to ensure only non-admin users can access investment routes"""

    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        current_user_id = int(get_jwt_identity())
        user = User.query.get(current_user_id)
        if not user:
            return jsonify({"error": "User not found"}), 404
        if user.is_admin:
            return jsonify(
                {
                    "error": "Admin users cannot manage investments. Please use a regular user account."
                }
            ), 403
        return fn(*args, **kwargs)

    return wrapper


@investments_bp.route("/", methods=["GET"])
@user_only
def get_investments():
    current_user_id = int(get_jwt_identity())
    investments = Investment.query.filter_by(user_id=current_user_id).all()

    # Calculate totals
    total_invested = sum(inv.nav * inv.units for inv in investments)
    total_current_value = sum(
        inv.mutual_fund.current_nav * inv.units
        for inv in investments
        if inv.mutual_fund
    )
    total_gain_loss = total_current_value - total_invested

    return jsonify(
        {
            "investments": [inv.to_dict() for inv in investments],
            "summary": {
                "total_invested": round(total_invested, 2),
                "total_current_value": round(total_current_value, 2),
                "total_gain_loss": round(total_gain_loss, 2),
                "total_gain_loss_percentage": round(
                    (total_gain_loss / total_invested * 100), 2
                )
                if total_invested > 0
                else 0,
            },
        }
    ), 200


@investments_bp.route("/", methods=["POST"])
@user_only
def add_investment():
    current_user_id = int(get_jwt_identity())
    data = request.get_json()

    if not data:
        return jsonify({"error": "No data provided"}), 400

    mutual_fund_id = data.get("mutual_fund_id")
    purchase_date = data.get("purchase_date")
    nav = data.get("nav")
    units = data.get("units")

    if not all([mutual_fund_id, purchase_date, nav, units]):
        return jsonify(
            {"error": "Mutual fund ID, purchase date, NAV, and units are required"}
        ), 400

    # Validate mutual fund exists and is active
    fund = MutualFund.query.get(mutual_fund_id)
    if not fund or not fund.is_active:
        return jsonify({"error": "Invalid or inactive mutual fund"}), 400

    # Parse date
    try:
        purchase_date = datetime.strptime(purchase_date, "%Y-%m-%d").date()
    except ValueError:
        return jsonify({"error": "Invalid date format. Use YYYY-MM-DD"}), 400

    # Validate numeric values
    try:
        nav = float(nav)
        units = float(units)
        if nav <= 0 or units <= 0:
            raise ValueError
    except ValueError:
        return jsonify({"error": "NAV and units must be positive numbers"}), 400

    # Create investment
    investment = Investment(
        user_id=current_user_id,
        mutual_fund_id=mutual_fund_id,
        purchase_date=purchase_date,
        nav=nav,
        units=units,
    )

    db.session.add(investment)
    db.session.commit()

    return jsonify(
        {"message": "Investment added successfully", "investment": investment.to_dict()}
    ), 201


@investments_bp.route("/<int:investment_id>", methods=["PUT"])
@user_only
def update_investment(investment_id):
    current_user_id = int(get_jwt_identity())
    investment = Investment.query.filter_by(
        id=investment_id, user_id=current_user_id
    ).first()

    if not investment:
        return jsonify({"error": "Investment not found"}), 404

    data = request.get_json()

    if data.get("purchase_date"):
        try:
            investment.purchase_date = datetime.strptime(
                data["purchase_date"], "%Y-%m-%d"
            ).date()
        except ValueError:
            return jsonify({"error": "Invalid date format. Use YYYY-MM-DD"}), 400

    if data.get("nav"):
        try:
            nav = float(data["nav"])
            if nav <= 0:
                raise ValueError
            investment.nav = nav
        except ValueError:
            return jsonify({"error": "NAV must be a positive number"}), 400

    if data.get("units"):
        try:
            units = float(data["units"])
            if units <= 0:
                raise ValueError
            investment.units = units
        except ValueError:
            return jsonify({"error": "Units must be a positive number"}), 400

    db.session.commit()

    return jsonify(
        {
            "message": "Investment updated successfully",
            "investment": investment.to_dict(),
        }
    ), 200


@investments_bp.route("/<int:investment_id>", methods=["DELETE"])
@user_only
def delete_investment(investment_id):
    current_user_id = int(get_jwt_identity())
    investment = Investment.query.filter_by(
        id=investment_id, user_id=current_user_id
    ).first()

    if not investment:
        return jsonify({"error": "Investment not found"}), 404

    db.session.delete(investment)
    db.session.commit()

    return jsonify({"message": "Investment deleted successfully"}), 200


def parse_investment_csv(file_content, user_id):
    """Parse and validate investment CSV, returns preview data"""
    try:
        stream = io.StringIO(file_content)
        csv_reader = csv.DictReader(stream)

        # Validate headers
        required_headers = ["mutual_fund_name", "purchase_date", "nav", "units"]
        if not csv_reader.fieldnames:
            return {"error": "CSV file is empty or invalid"}, 400

        missing_headers = [
            h for h in required_headers if h not in csv_reader.fieldnames
        ]
        if missing_headers:
            return {
                "error": f"Missing required columns: {', '.join(missing_headers)}"
            }, 400

        # Get all active mutual funds for name lookup
        funds = MutualFund.query.filter_by(is_active=True).all()
        fund_lookup = {fund.name.lower(): fund for fund in funds}

        # Get current investments for comparison
        current_investments = Investment.query.filter_by(user_id=user_id).all()
        current_total_invested = sum(inv.nav * inv.units for inv in current_investments)
        current_total_value = sum(
            inv.mutual_fund.current_nav * inv.units
            for inv in current_investments
            if inv.mutual_fund
        )

        preview_investments = []
        errors = []
        total_new_invested = 0

        for row_num, row in enumerate(csv_reader, start=2):
            try:
                fund_name = row.get("mutual_fund_name", "").strip()
                purchase_date_str = row.get("purchase_date", "").strip()
                nav_str = row.get("nav", "").strip()
                units_str = row.get("units", "").strip()

                # Validate row data
                if not all([fund_name, purchase_date_str, nav_str, units_str]):
                    errors.append(f"Row {row_num}: Missing required fields")
                    continue

                # Find mutual fund by name (case-insensitive)
                fund = fund_lookup.get(fund_name.lower())
                if not fund:
                    errors.append(f'Row {row_num}: Mutual fund "{fund_name}" not found')
                    continue

                # Parse date
                try:
                    purchase_date = datetime.strptime(
                        purchase_date_str, "%Y-%m-%d"
                    ).date()
                except ValueError:
                    errors.append(
                        f'Row {row_num}: Invalid date format "{purchase_date_str}". Use YYYY-MM-DD'
                    )
                    continue

                # Parse numeric values
                try:
                    nav = float(nav_str)
                    units = float(units_str)
                    if nav <= 0 or units <= 0:
                        errors.append(
                            f"Row {row_num}: NAV and units must be positive numbers"
                        )
                        continue
                except ValueError:
                    errors.append(f"Row {row_num}: Invalid NAV or units value")
                    continue

                invested_amount = round(nav * units, 2)
                current_value = round(fund.current_nav * units, 2)
                gain_loss = round(current_value - invested_amount, 2)

                preview_investments.append(
                    {
                        "row": row_num,
                        "mutual_fund_id": fund.id,
                        "mutual_fund_name": fund.name,
                        "mutual_fund_category": fund.category,
                        "purchase_date": purchase_date.isoformat(),
                        "nav": nav,
                        "current_nav": fund.current_nav,
                        "units": units,
                        "invested_amount": invested_amount,
                        "current_value": current_value,
                        "gain_loss": gain_loss,
                        "is_risky": fund.is_risky,
                    }
                )
                total_new_invested += invested_amount

            except Exception as e:
                errors.append(f"Row {row_num}: {str(e)}")

        return {
            "preview_investments": preview_investments,
            "investments_count": len(preview_investments),
            "total_new_invested": round(total_new_invested, 2),
            "current_portfolio": {
                "investments_count": len(current_investments),
                "total_invested": round(current_total_invested, 2),
                "total_value": round(current_total_value, 2),
            },
            "errors": errors,
            "error_count": len(errors),
        }, 200

    except Exception as e:
        return {"error": f"Failed to process CSV: {str(e)}"}, 500


@investments_bp.route("/preview-csv", methods=["POST"])
@user_only
def preview_csv():
    """Preview investments from CSV without applying"""
    current_user_id = int(get_jwt_identity())

    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]

    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    if not file.filename.endswith(".csv"):
        return jsonify({"error": "File must be a CSV"}), 400

    content = file.stream.read().decode("utf-8")
    result, status_code = parse_investment_csv(content, current_user_id)
    return jsonify(result), status_code


@investments_bp.route("/upload-csv", methods=["POST"])
@user_only
def upload_csv():
    """Upload investments from a CSV file"""
    current_user_id = int(get_jwt_identity())

    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]
    upload_mode = request.form.get("mode", "add")  # "add" or "replace"

    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    if not file.filename.endswith(".csv"):
        return jsonify({"error": "File must be a CSV"}), 400

    if upload_mode not in ["add", "replace"]:
        return jsonify({"error": "Invalid mode. Use 'add' or 'replace'"}), 400

    try:
        # Read the CSV file
        stream = io.StringIO(file.stream.read().decode("utf-8"))
        csv_reader = csv.DictReader(stream)

        # Validate headers
        required_headers = ["mutual_fund_name", "purchase_date", "nav", "units"]
        if not csv_reader.fieldnames:
            return jsonify({"error": "CSV file is empty or invalid"}), 400

        missing_headers = [
            h for h in required_headers if h not in csv_reader.fieldnames
        ]
        if missing_headers:
            return jsonify(
                {"error": f"Missing required columns: {', '.join(missing_headers)}"}
            ), 400

        # Get all active mutual funds for name lookup
        funds = MutualFund.query.filter_by(is_active=True).all()
        fund_lookup = {fund.name.lower(): fund for fund in funds}

        # If replace mode, delete all existing investments first
        deleted_count = 0
        if upload_mode == "replace":
            existing = Investment.query.filter_by(user_id=current_user_id).all()
            deleted_count = len(existing)
            for inv in existing:
                db.session.delete(inv)

        investments_added = 0
        errors = []

        for row_num, row in enumerate(csv_reader, start=2):
            try:
                fund_name = row.get("mutual_fund_name", "").strip()
                purchase_date_str = row.get("purchase_date", "").strip()
                nav_str = row.get("nav", "").strip()
                units_str = row.get("units", "").strip()

                # Validate row data
                if not all([fund_name, purchase_date_str, nav_str, units_str]):
                    errors.append(f"Row {row_num}: Missing required fields")
                    continue

                # Find mutual fund by name (case-insensitive)
                fund = fund_lookup.get(fund_name.lower())
                if not fund:
                    errors.append(f'Row {row_num}: Mutual fund "{fund_name}" not found')
                    continue

                # Parse date
                try:
                    purchase_date = datetime.strptime(
                        purchase_date_str, "%Y-%m-%d"
                    ).date()
                except ValueError:
                    errors.append(
                        f'Row {row_num}: Invalid date format "{purchase_date_str}". Use YYYY-MM-DD'
                    )
                    continue

                # Parse numeric values
                try:
                    nav = float(nav_str)
                    units = float(units_str)
                    if nav <= 0 or units <= 0:
                        errors.append(
                            f"Row {row_num}: NAV and units must be positive numbers"
                        )
                        continue
                except ValueError:
                    errors.append(f"Row {row_num}: Invalid NAV or units value")
                    continue

                # Create investment
                investment = Investment(
                    user_id=current_user_id,
                    mutual_fund_id=fund.id,
                    purchase_date=purchase_date,
                    nav=nav,
                    units=units,
                )
                db.session.add(investment)
                investments_added += 1

            except Exception as e:
                errors.append(f"Row {row_num}: {str(e)}")

        if investments_added > 0:
            db.session.commit()

        if upload_mode == "replace":
            message = f"Portfolio replaced: removed {deleted_count} old investment(s), added {investments_added} new investment(s)"
        else:
            message = (
                f"Successfully added {investments_added} investment(s) to portfolio"
            )

        response = {
            "message": message,
            "investments_added": investments_added,
            "mode": upload_mode,
        }

        if upload_mode == "replace":
            response["investments_removed"] = deleted_count

        if errors:
            response["errors"] = errors
            response["error_count"] = len(errors)
            response["message"] += f" with {len(errors)} error(s)"

        return jsonify(response), 201 if investments_added > 0 else 400

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Failed to process CSV: {str(e)}"}), 500
