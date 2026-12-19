from .models import State, Shelter, Warehouse, Weather, Location, RESOURCES

# Every name, population, stock and weather reading below is fictional.
SHELTERS = [
    ("Lashkar community hall", 26.2031, 78.1570, 120, 52, 0.35, 3, 19),
    ("Morar night shelter", 26.2284, 78.2226, 85, 38, 0.55, 5, 14),
    ("Thatipur relief centre", 26.2218, 78.2037, 160, 75, 0.40, 2, 23),
    ("Gole Ka Mandir shelter", 26.2423, 78.2008, 95, 43, 0.25, 1, 27),
    ("Hazira community space", 26.2554, 78.1739, 140, 66, 0.30, 2, 24),
    ("Dabra road transit shelter", 26.1612, 78.1883, 65, 18, 0.70, 8, 9),
    ("Bahodapur family shelter", 26.2351, 78.1435, 110, 49, 0.45, 4, 17),
    ("City Centre support hub", 26.2112, 78.1857, 70, 21, 0.85, 10, 7),
    ("Tansen Nagar shelter", 26.2471, 78.1635, 100, 45, 0.50, 4, 20),
    ("Sithouli outreach camp", 26.1376, 78.1814, 130, 67, 0.15, 0, 30),
    ("Kampoo community shelter", 26.1907, 78.1476, 90, 40, 0.60, 6, 12),
    ("Purani Chhawani camp", 26.2861, 78.1480, 150, 82, 0.20, -1, 32),
]


def seed() -> State:
    shelters = []
    for i, (name, lat, lon, people, vulnerable, protection, temp, wind) in enumerate(
        SHELTERS
    ):
        needs = [people, round(people * 0.55), round(people * 0.8)]
        coverage = [
            0.12,
            0.35,
            0.18,
            0.08,
            0.15,
            0.65,
            0.3,
            0.85,
            0.4,
            0.03,
            0.55,
            0.05,
        ][i]
        received = {r: int(q * coverage) for r, q in zip(RESOURCES, needs)}
        shelters.append(
            Shelter(
                id=f"s{i + 1:02}",
                name=name,
                lat=lat,
                lon=lon,
                capacity=people + 20 + i * 5,
                people=people,
                vulnerable=vulnerable,
                protection=protection,
                demand={r: q - received[r] for r, q in zip(RESOURCES, needs)},
                received=received,
                weather=Weather(minimum_c=temp, wind_kph=wind),
            )
        )
    warehouses = [
        Warehouse(
            id=f"w{i + 1}",
            name=name,
            lat=lat,
            lon=lon,
            stock=dict(zip(RESOURCES, stock)),
        )
        for i, (name, lat, lon, stock) in enumerate(
            [
                ("Lashkar central depot", 26.1980, 78.1650, (180, 85, 160)),
                ("Morar supply warehouse", 26.2360, 78.2250, (130, 65, 140)),
                ("Hazira relief depot", 26.2640, 78.1740, (145, 75, 130)),
                ("South corridor warehouse", 26.1630, 78.1700, (95, 45, 100)),
            ]
        )
    ]
    return State(
        shelters=shelters,
        warehouses=warehouses,
        collection_points=[
            Location(
                id="c1", name="Phool Bagh donation point", lat=26.2133, lon=78.1705
            ),
            Location(
                id="c2", name="University collection point", lat=26.2032, lon=78.1977
            ),
        ],
    )
