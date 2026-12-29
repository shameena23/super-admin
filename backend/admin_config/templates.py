"""The three starter templates. Static data: nothing here belongs to a company."""

_NAV = [
    {"id": "overview", "label": "Overview"},
]


def _starter(key, name, description, color):
    return {
        "template": key,
        "name": name,
        "description": description,
        "branding": {"theme": {"mode": "light", "primary_color": color}},
        "sidebar": [dict(item) for item in _NAV],
        "widgets": [],
        "resources": [],
    }


STARTERS = [
    _starter("modern", "Modern", "Card dashboard with a full sidebar.", "#4f46e5"),
    _starter("classic", "Classic", "Traditional table-first layout.", "#1d4ed8"),
    _starter("compact", "Compact", "Dense layout for more data per screen.", "#0f766e"),
]
