"""
Script to populate NAV history with sample data for all mutual funds.
This creates realistic NAV fluctuation data for the past 6 months.
"""

import random
from datetime import datetime, timedelta

from app import create_app
from models import MutualFund, NavHistory, db


def generate_nav_history():
    """Generate NAV history data for all mutual funds"""
    app = create_app()

    with app.app_context():
        # Get all mutual funds
        funds = MutualFund.query.all()

        if not funds:
            print("No mutual funds found. Please run the app first to seed data.")
            return

        print(f"Found {len(funds)} mutual funds. Generating NAV history...")

        # Generate NAV data for the past 180 days (6 months)
        end_date = datetime.now().date()
        start_date = end_date - timedelta(days=180)

        for fund in funds:
            print(f"\nGenerating NAV history for: {fund.name}")

            # Start with a base NAV (80% of current NAV to show growth)
            base_nav = fund.current_nav * 0.80
            current_nav = base_nav

            # Define volatility based on fund category
            volatility = {
                "Large Cap": 0.008,
                "Mid Cap": 0.012,
                "Small Cap": 0.018,
                "Large & Mid Cap": 0.010,
                "Flexi Cap": 0.011,
                "Index Fund": 0.007,
                "ELSS": 0.013,
                "Hybrid": 0.006,
            }.get(fund.category, 0.01)

            # Add a slight upward bias for growth
            drift = 0.0003

            # Generate daily NAV values
            current_date = start_date
            previous_nav = None
            nav_entries = []

            while current_date <= end_date:
                # Skip weekends (Saturday=5, Sunday=6)
                if current_date.weekday() < 5:
                    # Generate random daily change with drift
                    daily_change = random.gauss(drift, volatility)
                    current_nav = current_nav * (1 + daily_change)

                    # Ensure NAV doesn't go negative
                    current_nav = max(current_nav, 1.0)

                    # Calculate change from previous
                    change_amount = None
                    change_percent = None
                    if previous_nav:
                        change_amount = round(current_nav - previous_nav, 4)
                        change_percent = round((change_amount / previous_nav) * 100, 4)

                    nav_entries.append(
                        {
                            "mutual_fund_id": fund.id,
                            "nav_date": current_date,
                            "nav_value": round(current_nav, 2),
                            "previous_nav": round(previous_nav, 2)
                            if previous_nav
                            else None,
                            "change_amount": change_amount,
                            "change_percent": change_percent,
                        }
                    )

                    previous_nav = current_nav

                current_date += timedelta(days=1)

            # Check for existing entries and delete them
            NavHistory.query.filter_by(mutual_fund_id=fund.id).delete()

            # Bulk insert NAV history
            for entry in nav_entries:
                nav_history = NavHistory(**entry)
                db.session.add(nav_history)

            # Update fund's current NAV to the last generated value
            fund.current_nav = round(current_nav, 2)

            print(f"  - Generated {len(nav_entries)} NAV entries")
            print(
                f"  - NAV range: ₹{min(e['nav_value'] for e in nav_entries):.2f} - ₹{max(e['nav_value'] for e in nav_entries):.2f}"
            )
            print(f"  - Current NAV: ₹{fund.current_nav:.2f}")

        # Commit all changes
        db.session.commit()
        print("\n✅ NAV history populated successfully!")

        # Print summary
        total_entries = NavHistory.query.count()
        print(f"\nSummary:")
        print(f"  - Total NAV history entries: {total_entries}")
        print(f"  - Funds updated: {len(funds)}")
        print(f"  - Date range: {start_date} to {end_date}")


if __name__ == "__main__":
    generate_nav_history()
