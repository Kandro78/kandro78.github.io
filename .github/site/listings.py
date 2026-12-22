"""Index only named features found in public descriptions. Keep raw responses off disk."""
import re,html
from pathlib import Path
import metrics

path=Path('.github/release-notes.json')
notes=metrics.read(path,{})
terms="""God mode|Invincibility|Invulnerability|Unlimited health|Infinite health|Unlimited stamina|Infinite stamina|Unlimited mana|Infinite mana|Unlimited magicka|Infinite ammo|Unlimited ammo|Teleport|Fast travel|Waypoints|Map markers|Interactive map|Collectibles|Item editor|Item browser|Item spawner|Add items|Spawn items|Inventory|Carry weight|Unlimited weight|Equipment|Weapons|Armor|Armour|Crafting|Gold|Money|Coins|Skill points|Skills|Level up|Experience|Perks|Attributes|Stats|Reputation|Relationships|Companions|Followers|Quests|Achievements|Difficulty|Time of day|Weather|Game speed|Movement speed|Speed multiplier|No fall damage|Free camera|First person|Third person|Jump height|Double jump|Sprint|No cooldown|Unlimited resources|Resources|Research|Diplomacy|Units|Recruitment|Bosses|Damage multiplier|One hit kill|One hit kills|Durability|Health|Stamina|Hunger|Thirst|Fatigue|Weightless|Lockpicking|Stealth|Invisibility|Water breathing|Water walking|No clip|Noclip|Rerolls|Luck|Revive|Save editor|Hotkeys|Skip logos|Startup logos|Translations|Bug fixes|Restored content|Stack merger|Passive regeneration|Passive tree""".split('|')

def features(text):
    text=html.unescape(re.sub(r'<[^>]*>|\[[^]]*\]',' ',text or ''))
    text=' '.join(re.findall(r'\w+',text.lower()))
    return [t for t in terms if ' '+t.lower()+' ' in ' '+text+' ']

def add(k,v,source,lines):
    if not v or not re.fullmatch(r'[\w.+ -]{1,80}',v):return
    public=[str(s).strip() for s in lines if s and not re.search(r'(?i)file://|[a-z]:\\|github_pat_|gh[pousr]_|NEXUS_API_KEY|BEGIN PRIVATE KEY',str(s))]
    if public:notes.setdefault(k,{}).setdefault(v,{})[source]=public

def save():
    metrics.save(path,notes)
