import csv
import io
from datetime import datetime
from functools import wraps

from flask import Blueprint, Response, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from models import MutualFund, NavHistory, User, db

admin_bp = Blueprint("admin", __name__)


def admin_required(fn):
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        current_user_id = int(get_jwt_identity())
        user = User.query.get(current_user_id)
        if not user or not user.is_admin:
            return jsonify({"error": "Admin access required"}), 403
        return fn(*args, **kwargs)

    return wrapper


def record_nav_history(fund, new_nav, nav_date):
    """Record NAV change in history table"""
    previous_nav = fund.current_nav
    change_amount = round(new_nav - previous_nav, 4) if previous_nav else None
    change_percent = (
        round((change_amount / previous_nav * 100), 4)
        if previous_nav and previous_nav > 0
        else None
    )

    # Check if entry for this date already exists
    existing = NavHistory.query.filter_by(
        mutual_fund_id=fund.id,
        nav_date=nav_date
        if isinstance(nav_date, datetime)
        else datetime.strptime(nav_date, "%Y-%m-%d").date()
        if isinstance(nav_date, str)
        else nav_date,
    ).first()

    nav_date_obj = (
        nav_date.date()
        if isinstance(nav_date, datetime)
        else (
            datetime.strptime(nav_date, "%Y-%m-%d").date()
            if isinstance(nav_date, str)
            else nav_date
        )
    )

    if existing:
        # Update existing entry
        existing.nav_value = new_nav
        existing.previous_nav = previous_nav
        existing.change_amount = change_amount
        existing.change_percent = change_percent
        return existing
    else:
        # Create new entry
        nav_history = NavHistory(
            mutual_fund_id=fund.id,
            nav_date=nav_date_obj,
            nav_value=new_nav,
            previous_nav=previous_nav,
            change_amount=change_amount,
            change_percent=change_percent,
        )
        db.session.add(nav_history)
        return nav_history


@admin_bp.route("/mutual-funds", methods=["GET"])
@admin_required
def get_all_mutual_funds():
    # Admin can see all funds including inactive ones
    funds = MutualFund.query.all()
    return jsonify({"mutual_funds": [fund.to_dict() for fund in funds]}), 200


@admin_bp.route("/mutual-funds", methods=["POST"])
@admin_required
def create_mutual_fund():
    data = request.get_json()

    if not data:
        return jsonify({"error": "No data provided"}), 400

    name = data.get("name")
    category = data.get("category")
    description = data.get("description", "")
    current_nav = data.get("current_nav", 0.0)

    if not name or not category:
        return jsonify({"error": "Name and category are required"}), 400

    # Check if fund with same name exists
    existing_fund = MutualFund.query.filter_by(name=name).first()
    if existing_fund:
        return jsonify({"error": "Mutual fund with this name already exists"}), 409

    fund = MutualFund(
        name=name,
        category=category,
        description=description,
        current_nav=float(current_nav),
    )

    db.session.add(fund)
    db.session.commit()

    return jsonify(
        {"message": "Mutual fund created successfully", "mutual_fund": fund.to_dict()}
    ), 201


@admin_bp.route("/mutual-funds/<int:fund_id>", methods=["PUT"])
@admin_required
def update_mutual_fund(fund_id):
    fund = MutualFund.query.get(fund_id)

    if not fund:
        return jsonify({"error": "Mutual fund not found"}), 404

    data = request.get_json()

    if data.get("name"):
        # Check if another fund with same name exists
        existing_fund = MutualFund.query.filter(
            MutualFund.name == data["name"], MutualFund.id != fund_id
        ).first()
        if existing_fund:
            return jsonify(
                {"error": "Another mutual fund with this name already exists"}
            ), 409
        fund.name = data["name"]

    if data.get("category"):
        fund.category = data["category"]

    if "description" in data:
        fund.description = data["description"]

    if "current_nav" in data:
        try:
            new_nav = float(data["current_nav"])
            # Record NAV history if NAV changed
            if fund.current_nav != new_nav:
                record_nav_history(fund, new_nav, datetime.utcnow().date())
            fund.current_nav = new_nav
        except ValueError:
            return jsonify({"error": "Current NAV must be a number"}), 400

    if "is_active" in data:
        fund.is_active = bool(data["is_active"])

    db.session.commit()

    return jsonify(
        {"message": "Mutual fund updated successfully", "mutual_fund": fund.to_dict()}
    ), 200


@admin_bp.route("/mutual-funds/<int:fund_id>", methods=["DELETE"])
@admin_required
def delete_mutual_fund(fund_id):
    fund = MutualFund.query.get(fund_id)

    if not fund:
        return jsonify({"error": "Mutual fund not found"}), 404

    # Soft delete - just mark as inactive
    fund.is_active = False
    db.session.commit()

    return jsonify({"message": "Mutual fund deactivated successfully"}), 200


@admin_bp.route("/mutual-funds/<int:fund_id>/permanent", methods=["DELETE"])
@admin_required
def permanently_delete_mutual_fund(fund_id):
    fund = MutualFund.query.get(fund_id)

    if not fund:
        return jsonify({"error": "Mutual fund not found"}), 404

    # Check if there are any investments linked to this fund
    if fund.investments:
        return jsonify(
            {
                "error": "Cannot delete mutual fund with existing investments. Deactivate it instead."
            }
        ), 400

    db.session.delete(fund)
    db.session.commit()

    return jsonify({"message": "Mutual fund permanently deleted"}), 200


@admin_bp.route("/users", methods=["GET"])
@admin_required
def get_all_users():
    users = User.query.all()
    return jsonify({"users": [user.to_dict() for user in users]}), 200


@admin_bp.route("/mutual-funds/<int:fund_id>/risk", methods=["PUT"])
@admin_required
def update_fund_risk_status(fund_id):
    """Mark or unmark a mutual fund as risky with comments"""
    fund = MutualFund.query.get(fund_id)

    if not fund:
        return jsonify({"error": "Mutual fund not found"}), 404

    data = request.get_json()

    if data is None:
        return jsonify({"error": "No data provided"}), 400

    # Update risk status
    if "is_risky" in data:
        fund.is_risky = bool(data["is_risky"])
        if fund.is_risky:
            fund.risk_marked_at = datetime.utcnow()
        else:
            fund.risk_marked_at = None
            fund.risk_comments = None

    # Update risk comments (only if marking as risky)
    if "risk_comments" in data and fund.is_risky:
        fund.risk_comments = data["risk_comments"]

    db.session.commit()

    return jsonify(
        {
            "message": f"Mutual fund {'marked as risky' if fund.is_risky else 'risk status cleared'} successfully",
            "mutual_fund": fund.to_dict(),
        }
    ), 200


@admin_bp.route("/mutual-funds/export-csv", methods=["GET"])
@admin_required
def export_mutual_funds_csv():
    """Export all mutual funds as CSV for NAV update"""
    funds = MutualFund.query.filter_by(is_active=True).order_by(MutualFund.id).all()

    # Create CSV in memory
    output = io.StringIO()
    writer = csv.writer(output)

    # Write header
    writer.writerow(["fund_id", "fund_name", "category", "current_nav"])

    # Write data
    for fund in funds:
        writer.writerow([fund.id, fund.name, fund.category, fund.current_nav])

    # Create response
    output.seek(0)
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=mutual_funds_nav_{datetime.now().strftime('%Y%m%d')}.csv"
        },
    )


def parse_nav_csv(file, nav_date_str=None):
    """Parse and validate NAV CSV file, returns preview data without applying changes"""
    # Parse the date if provided
    if nav_date_str:
        try:
            update_date = datetime.strptime(nav_date_str, "%Y-%m-%d")
            nav_date_obj = update_date.date()
        except ValueError:
            return {"error": "Invalid date format. Use YYYY-MM-DD"}, 400
    else:
        update_date = datetime.utcnow()
        nav_date_obj = update_date.date()

    try:
        # Read the CSV file
        content = file.stream.read().decode("utf-8")
        stream = io.StringIO(content)
        csv_reader = csv.DictReader(stream)

        # Validate headers
        if not csv_reader.fieldnames:
            return {"error": "CSV file is empty or invalid"}, 400

        # Check for required columns
        has_fund_id = "fund_id" in csv_reader.fieldnames
        has_fund_name = "fund_name" in csv_reader.fieldnames
        has_new_nav = "new_nav" in csv_reader.fieldnames
        has_current_nav = "current_nav" in csv_reader.fieldnames

        if not (has_fund_id or has_fund_name):
            return {"error": "CSV must contain 'fund_id' or 'fund_name' column"}, 400

        if not (has_new_nav or has_current_nav):
            return {"error": "CSV must contain 'new_nav' or 'current_nav' column"}, 400

        nav_column = "new_nav" if has_new_nav else "current_nav"

        # Build lookup for funds
        funds_by_id = {fund.id: fund for fund in MutualFund.query.all()}
        funds_by_name = {fund.name.lower(): fund for fund in MutualFund.query.all()}

        # Get existing NAV history for the selected date
        existing_nav_history = {
            h.mutual_fund_id: h
            for h in NavHistory.query.filter_by(nav_date=nav_date_obj).all()
        }

        preview_changes = []
        errors = []
        new_entries_count = 0
        update_entries_count = 0

        for row_num, row in enumerate(csv_reader, start=2):
            try:
                # Find the fund
                fund = None
                fund_identifier = None

                if has_fund_id and row.get("fund_id", "").strip():
                    try:
                        fund_id = int(row["fund_id"].strip())
                        fund = funds_by_id.get(fund_id)
                        fund_identifier = f"ID {fund_id}"
                    except ValueError:
                        errors.append(
                            f"Row {row_num}: Invalid fund_id '{row['fund_id']}'"
                        )
                        continue
                elif has_fund_name and row.get("fund_name", "").strip():
                    fund_name = row["fund_name"].strip()
                    fund = funds_by_name.get(fund_name.lower())
                    fund_identifier = f"'{fund_name}'"
                else:
                    errors.append(f"Row {row_num}: No fund identifier provided")
                    continue

                if not fund:
                    errors.append(f"Row {row_num}: Fund {fund_identifier} not found")
                    continue

                # Get the new NAV value
                nav_str = row.get(nav_column, "").strip()
                if not nav_str:
                    errors.append(
                        f"Row {row_num}: No NAV value provided for {fund.name}"
                    )
                    continue

                try:
                    new_nav = float(nav_str)
                    if new_nav < 0:
                        errors.append(
                            f"Row {row_num}: NAV cannot be negative for {fund.name}"
                        )
                        continue
                except ValueError:
                    errors.append(
                        f"Row {row_num}: Invalid NAV value '{nav_str}' for {fund.name}"
                    )
                    continue

                # Check if there's existing NAV history for this fund on this date
                existing_entry = existing_nav_history.get(fund.id)

                if existing_entry:
                    # Compare with existing history entry for this date
                    old_nav = existing_entry.nav_value
                    is_new_entry = False

                    # Skip if no change
                    if old_nav == new_nav:
                        continue

                    update_entries_count += 1
                else:
                    # New entry - compare with current NAV
                    old_nav = fund.current_nav
                    is_new_entry = True
                    new_entries_count += 1

                # Calculate change
                change = round(new_nav - old_nav, 2)
                change_percent = (
                    round((change / old_nav * 100), 2) if old_nav > 0 else 0
                )

                preview_changes.append(
                    {
                        "fund_id": fund.id,
                        "fund_name": fund.name,
                        "category": fund.category,
                        "current_nav": fund.current_nav,  # Always show current NAV for reference
                        "existing_nav_for_date": existing_entry.nav_value
                        if existing_entry
                        else None,
                        "old_nav": old_nav,  # What we're comparing against
                        "new_nav": new_nav,
                        "change": change,
                        "change_percent": change_percent,
                        "is_new_entry": is_new_entry,  # True if no history exists for this date
                        "entry_type": "new" if is_new_entry else "update",
                    }
                )

            except Exception as e:
                errors.append(f"Row {row_num}: {str(e)}")

        return {
            "nav_date": update_date.strftime("%Y-%m-%d"),
            "preview_changes": preview_changes,
            "changes_count": len(preview_changes),
            "new_entries_count": new_entries_count,
            "update_entries_count": update_entries_count,
            "errors": errors,
            "error_count": len(errors),
            "csv_content": content,  # Store for later use
        }, 200

    except Exception as e:
        return {"error": f"Failed to process CSV: {str(e)}"}, 500


@admin_bp.route("/mutual-funds/preview-nav", methods=["POST"])
@admin_required
def preview_nav_update():
    """Preview NAV changes from CSV without applying them"""
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]
    nav_date = request.form.get("nav_date")

    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    if not file.filename.endswith(".csv"):
        return jsonify({"error": "File must be a CSV"}), 400

    result, status_code = parse_nav_csv(file, nav_date)

    # Remove csv_content from preview response (not needed in frontend)
    if "csv_content" in result:
        del result["csv_content"]

    return jsonify(result), status_code


@admin_bp.route("/mutual-funds/update-nav", methods=["POST"])
@admin_required
def update_nav_from_csv():
    """Update NAV for multiple funds from CSV upload"""
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]
    nav_date = request.form.get("nav_date")

    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    if not file.filename.endswith(".csv"):
        return jsonify({"error": "File must be a CSV"}), 400

    # Parse the date if provided
    update_date = None
    if nav_date:
        try:
            update_date = datetime.strptime(nav_date, "%Y-%m-%d")
        except ValueError:
            return jsonify({"error": "Invalid date format. Use YYYY-MM-DD"}), 400
    else:
        update_date = datetime.utcnow()

    try:
        # Read the CSV file
        stream = io.StringIO(file.stream.read().decode("utf-8"))
        csv_reader = csv.DictReader(stream)

        # Validate headers - we need at least fund identifier and new_nav
        if not csv_reader.fieldnames:
            return jsonify({"error": "CSV file is empty or invalid"}), 400

        # Check for required columns (either fund_id or fund_name, and new_nav or current_nav)
        has_fund_id = "fund_id" in csv_reader.fieldnames
        has_fund_name = "fund_name" in csv_reader.fieldnames
        has_new_nav = "new_nav" in csv_reader.fieldnames
        has_current_nav = "current_nav" in csv_reader.fieldnames

        if not (has_fund_id or has_fund_name):
            return jsonify(
                {"error": "CSV must contain 'fund_id' or 'fund_name' column"}
            ), 400

        if not (has_new_nav or has_current_nav):
            return jsonify(
                {"error": "CSV must contain 'new_nav' or 'current_nav' column"}
            ), 400

        nav_column = "new_nav" if has_new_nav else "current_nav"

        # Build lookup for funds
        funds_by_id = {fund.id: fund for fund in MutualFund.query.all()}
        funds_by_name = {fund.name.lower(): fund for fund in MutualFund.query.all()}

        updated_count = 0
        errors = []
        updated_funds = []

        for row_num, row in enumerate(csv_reader, start=2):
            try:
                # Find the fund
                fund = None
                fund_identifier = None

                if has_fund_id and row.get("fund_id", "").strip():
                    try:
                        fund_id = int(row["fund_id"].strip())
                        fund = funds_by_id.get(fund_id)
                        fund_identifier = f"ID {fund_id}"
                    except ValueError:
                        errors.append(
                            f"Row {row_num}: Invalid fund_id '{row['fund_id']}'"
                        )
                        continue
                elif has_fund_name and row.get("fund_name", "").strip():
                    fund_name = row["fund_name"].strip()
                    fund = funds_by_name.get(fund_name.lower())
                    fund_identifier = f"'{fund_name}'"
                else:
                    errors.append(f"Row {row_num}: No fund identifier provided")
                    continue

                if not fund:
                    errors.append(f"Row {row_num}: Fund {fund_identifier} not found")
                    continue

                # Get the new NAV value
                nav_str = row.get(nav_column, "").strip()
                if not nav_str:
                    errors.append(
                        f"Row {row_num}: No NAV value provided for {fund.name}"
                    )
                    continue

                try:
                    new_nav = float(nav_str)
                    if new_nav < 0:
                        errors.append(
                            f"Row {row_num}: NAV cannot be negative for {fund.name}"
                        )
                        continue
                except ValueError:
                    errors.append(
                        f"Row {row_num}: Invalid NAV value '{nav_str}' for {fund.name}"
                    )
                    continue

                # Update the fund's NAV and record history
                old_nav = fund.current_nav
                if old_nav != new_nav:
                    record_nav_history(fund, new_nav, update_date)
                fund.current_nav = new_nav
                fund.updated_at = update_date
                updated_count += 1
                updated_funds.append(
                    {
                        "fund_id": fund.id,
                        "fund_name": fund.name,
                        "old_nav": old_nav,
                        "new_nav": new_nav,
                    }
                )

            except Exception as e:
                errors.append(f"Row {row_num}: {str(e)}")

        if updated_count > 0:
            db.session.commit()

        response = {
            "message": f"Successfully updated NAV for {updated_count} fund(s)",
            "nav_date": update_date.strftime("%Y-%m-%d"),
            "updated_count": updated_count,
            "updated_funds": updated_funds,
        }

        if errors:
            response["errors"] = errors
            response["error_count"] = len(errors)

        return jsonify(response), 200 if updated_count > 0 else 400

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Failed to process CSV: {str(e)}"}), 500


@admin_bp.route("/mutual-funds/<int:fund_id>/nav-history", methods=["GET"])
@admin_required
def get_fund_nav_history(fund_id):
    """Get NAV history for a specific fund"""
    fund = MutualFund.query.get(fund_id)

    if not fund:
        return jsonify({"error": "Mutual fund not found"}), 404

    # Get optional query parameters
    limit = request.args.get("limit", 30, type=int)
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    query = NavHistory.query.filter_by(mutual_fund_id=fund_id)

    if start_date:
        try:
            start = datetime.strptime(start_date, "%Y-%m-%d").date()
            query = query.filter(NavHistory.nav_date >= start)
        except ValueError:
            pass

    if end_date:
        try:
            end = datetime.strptime(end_date, "%Y-%m-%d").date()
            query = query.filter(NavHistory.nav_date <= end)
        except ValueError:
            pass

    history = query.order_by(NavHistory.nav_date.desc()).limit(limit).all()

    return jsonify(
        {
            "fund": fund.to_dict(),
            "nav_history": [h.to_dict() for h in history],
            "total_records": len(history),
        }
    ), 200


@admin_bp.route("/nav-history/all", methods=["GET"])
@admin_required
def get_all_nav_history():
    """Get recent NAV history across all funds"""
    limit = request.args.get("limit", 50, type=int)
    nav_date = request.args.get("date")

    query = NavHistory.query

    if nav_date:
        try:
            date_obj = datetime.strptime(nav_date, "%Y-%m-%d").date()
            query = query.filter(NavHistory.nav_date == date_obj)
        except ValueError:
            pass

    history = (
        query.order_by(NavHistory.nav_date.desc(), NavHistory.mutual_fund_id)
        .limit(limit)
        .all()
    )

    return jsonify(
        {"nav_history": [h.to_dict() for h in history], "total_records": len(history)}
    ), 200


@admin_bp.route("/nav-history/dates", methods=["GET"])
@admin_required
def get_nav_update_dates():
    """Get list of dates when NAV was updated"""
    dates = (
        db.session.query(NavHistory.nav_date)
        .distinct()
        .order_by(NavHistory.nav_date.desc())
        .limit(30)
        .all()
    )

    return jsonify({"dates": [d[0].isoformat() for d in dates]}), 200
