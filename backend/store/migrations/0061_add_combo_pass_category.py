from django.db import migrations


def create_combo_pass_category(apps, schema_editor):
    Category = apps.get_model("store", "Category")
    Category.objects.get_or_create(
        slug="combo-pass",
        defaults={
            "name": "Combo & Pass",
            "description": "Discounted multi-product bundles and Season / VIP Passes",
            "icon": "combo-pass",
            "is_active": True,
        },
    )


def remove_combo_pass_category(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("store", "0060_alter_asset_coming_soon_badge_and_more"),
    ]

    operations = [
        migrations.RunPython(create_combo_pass_category, remove_combo_pass_category),
    ]
