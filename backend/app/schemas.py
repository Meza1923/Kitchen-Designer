import uuid
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

ElementCategory = Literal[
    "base_cabinet",
    "upper_cabinet",
    "tall_cabinet",
    "corner_blocker",
    "filler",
    "shelf",
    "fridge",
    "washing_machine",
    "under_counter_oven",
    "sink",
    "stove",
    "water_bar",
    "coffee_machine",
    "window",
    "door",
    "socket",
    "power_socket",
    "dishwasher",
    "trash_cabinet",
    "hood",
    "end_panel",
    "stool",  # island designer (#14): a chair at the island
    "column",  # column or pipe box standing against a wall (#6 phase 2)
    "partition_joint",  # derived: where a partition wall meets its host wall (#10); not user-editable
]
TallZoneType = Literal["door", "drawers", "oven", "microwave", "coffee", "open"]
FridgeType = Literal["side_by_side", "french_door", "top_bottom"]
HandlePosition = Literal["top", "middle", "bottom"]


class Paint(BaseModel):
    """A flat colour (#24): hex "#rrggbb", matte (default) or gloss."""

    hex: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    finish: Optional[Literal["matte", "gloss"]] = None
    # A material look (#25) drawn over the colour; missing means a plain colour
    texture: Optional[Literal["wood", "marble", "quartz", "concrete", "planks", "tiles"]] = None


class ProjectColours(BaseModel):
    """The kitchen's colours (#24), shown in 3D; missing ones use the built-in defaults."""

    countertop: Optional[Paint] = None
    floor: Optional[Paint] = None
    # All the cabinets (fronts and sides); a cabinet or a single front can override it
    cabinets: Optional[Paint] = None
    # #25: wall colour, backsplash (missing = none), handle finish, door style and lights
    walls: Optional[Paint] = None
    backsplash: Optional[Paint] = None
    # Backsplash colour: missing = the countertop's colour and material; true = its own (`backsplash`)
    backsplashOwn: Optional[bool] = None
    # Backsplash height above the countertop (cm); missing = up to the wall cabinets
    backsplashHeightCm: Optional[float] = Field(default=None, ge=1, le=200)
    handles: Optional[Literal["chrome", "steel", "black", "brass"]] = None
    doorStyle: Optional[Literal["flat", "shaker"]] = None
    ledStrips: Optional[bool] = None
    pendants: Optional[bool] = None


class TallZoneConfig(BaseModel):
    id: str
    type: TallZoneType
    heightCm: Optional[float] = None  # zone height in cm (#17); the zones of a tower add up to its box
    heightPct: Optional[float] = None  # before #17: share of the box in %; converted to heightCm on load
    drawerCount: Optional[int] = None
    doorCount: Optional[Literal[1, 2]] = None  # door zones; missing means 1
    shelfCount: Optional[int] = Field(default=None, ge=0, le=5)  # door and open zones; missing means none
    flap: Optional[bool] = None  # door zones (#19): one lift-up flap hinged at the top instead of hinged doors


class KitchenItem(BaseModel):
    id: str
    category: ElementCategory
    label: Optional[str] = None
    x: float
    y: float
    width: float
    height: float
    depth: Optional[float] = None  # cm into the room; filled with a category default by the client
    hasToeKick: bool = False
    toeKickHeight: float = 10
    noCountertop: Optional[bool] = None  # counter-bearing units only: leave out the countertop slab
    frontType: Literal["doors", "drawers", "open"] = "doors"
    doorCount: Literal[1, 2] = 1
    drawerCount: int = Field(default=3, ge=1, le=5)
    drawerSplitPcts: list[float] = Field(default_factory=list)
    shelfCount: Optional[int] = Field(default=None, ge=0, le=5)  # base / upper cabinets: internal shelves
    tallZones: Optional[list[TallZoneConfig]] = None
    sinkBowls: Optional[Literal[1, 2]] = None
    hasFaucet: Optional[bool] = None
    burnerCount: Optional[Literal[4, 5]] = None
    cooktopType: Optional[Literal["electric", "induction", "gas"]] = None  # stove; missing means electric
    dishwasherFront: Optional[Literal["integrated", "visible"]] = None  # dishwasher; missing means integrated
    stoolType: Optional[Literal["bar", "counter"]] = None  # stool: seat 75 (bar) or 65 (counter); missing means bar
    fridgeType: Optional[FridgeType] = None  # missing means side-by-side
    doorHinge: Optional[Literal["left", "right"]] = None
    doorSwing: Optional[Literal["in", "out"]] = None
    socketCount: Optional[Literal[1, 2, 3, 4]] = None
    handlePosition: Optional[HandlePosition] = None  # cabinet doors (#18); missing means the project default
    # Vegetable storage (#21), base cabinets: a ventilated door cupboard, or which drawers (0 = top) are ventilated
    ventilated: Optional[bool] = None
    ventDrawers: Optional[list[int]] = None
    # Colours (#24): the whole cabinet, and single fronts by their index (see frontPanels in the client)
    frontColour: Optional[Paint] = None
    partColours: Optional[dict[str, Paint]] = None


class HandleDefaults(BaseModel):
    """Where door handles sit by default (#18); missing means base top, wall bottom, tower middle."""

    base: Optional[HandlePosition] = None
    upper: Optional[HandlePosition] = None
    tall: Optional[HandlePosition] = None


class WallRun(BaseModel):
    id: str
    name: str
    kind: Literal["wall", "island", "partition"] = "wall"
    side: Optional[Literal["north", "east", "south", "west"]] = None
    segment: Optional[int] = Field(default=None, ge=0)  # walls only: index of its room-outline segment
    removed: Optional[bool] = None  # walls only: open side of the room
    widthCm: float = 400
    heightCm: float = 260
    countertopThicknessCm: float = 3
    # Walls only (#23): floor units and counter appliances stand this far from the wall (cm); fridges stay against it.
    wallOffsetCm: Optional[float] = Field(default=None, ge=0, le=50)
    items: list[KitchenItem] = Field(default_factory=list)
    # Islands only
    planX: Optional[float] = None
    planY: Optional[float] = None
    depthCm: Optional[float] = None
    rotationDeg: Optional[Literal[0, 90, 180, 270]] = None
    # Partition faces only (#10): both faces of one partition share partitionId and the host geometry.
    partitionId: Optional[str] = None
    # Partitions: which face. Islands (#14): side "b" (back), "left" / "right" ends; missing or "a" is the front.
    face: Optional[Literal["a", "b", "left", "right"]] = None
    hostId: Optional[str] = None  # partition: the wall it stands on (T-joint); island side B: its side-A island
    hostX: Optional[float] = None  # cm along the host wall to the partition's side-A face
    # Islands (#15): end profiles on side A (the overhang is computed from the countertop and the cabinets)
    leftProfile: Optional[Literal["none", "panel", "waterfall"]] = None
    rightProfile: Optional[Literal["none", "panel", "waterfall"]] = None


class PlanPoint(BaseModel):
    x: float
    y: float


class Room(BaseModel):
    widthCm: float = 400
    depthCm: float = 300
    heightCm: float = 260
    # Corner points, clockwise, 90° corners (feature #6). Missing means the widthCm × depthCm rectangle.
    outline: Optional[list[PlanPoint]] = Field(default=None, min_length=4)


class ProjectData(BaseModel):
    # Optional so projects saved before the plan view still load; the client migrates them.
    room: Optional[Room] = None
    walls: list[WallRun]
    activeWallId: str
    # Warnings the user chose to silence (#16): keys from the client's violationKey
    silenced: Optional[list[str]] = None
    handleDefaults: Optional[HandleDefaults] = None
    colours: Optional[ProjectColours] = None  # #24


def default_project_data() -> ProjectData:
    room = Room()
    sides = [
        ("A", "north", room.widthCm),
        ("B", "east", room.depthCm),
        ("C", "south", room.widthCm),
        ("D", "west", room.depthCm),
    ]
    walls = [
        WallRun(
            id=str(uuid.uuid4()), name=f"Wall {letter}", kind="wall", side=side, widthCm=length, heightCm=room.heightCm
        )
        for letter, side, length in sides
    ]
    return ProjectData(room=room, walls=walls, activeWallId=walls[0].id)


class ProjectCreate(BaseModel):
    name: str = Field(default="Untitled Kitchen", min_length=1, max_length=255)
    data: Optional[ProjectData] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    data: Optional[ProjectData] = None


class ProjectSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    updated_at: datetime


class ProjectOut(ProjectSummary):
    data: ProjectData
    created_at: datetime
