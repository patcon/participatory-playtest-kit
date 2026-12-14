"""The recordings the jungle is made from: each one's name in this pipeline, and its Wikimedia Commons file.

Credited in CREDITS.md, which must change with this list.
"""

# name: Commons file title (without the "File:" prefix)
RECORDINGS = {
    "treecricket": "Oecanthus pellucens - Tree Cricket XC558882.mp3",
    "treecricket2": "Oecanthus pellucens song 23C.wav",
    "pinecrickets": "Audio Hörbild Grillenzirpen - nachts um 3 im Föhrenwald Mödling.wav",
    "fieldcricket": "BioAcoustica 432 2 Gryllus campestris 656r1b.flac",
    "katydid": "Pterophylla camellifolia singing.wav",
    "orthoptera": "Orthoptera Calls - Wyckoff, New Jersey 2024-08-15.mp3",
    "soundscape": "Sonus naturalis - Soundscape XC446158.mp3",
    "Cicada": "Cicada 20200619.wav",
    "Black_Prince_Cicada_Psaltoda_p": "Black-Prince-Cicada- Psaltoda-plaga.wav",
    "Pseudacris_triseriata_chorus": "Pseudacris triseriata chorus.wav",
    "treefrogs_rain": "Tree frogs and rain 75 sec.wav",
    "thundercrack": "Thunder crack 2B.wav",
    "thunderroll": "Thunder Sound.flac",
    "nosferatu": "Nosferatu thunderclap - Richard Humphries.wav",
    "whistler": "Pachycephala pectoralis - Australian Golden Whistler XC446853.mp3",
    "toucanA": "Ramphastos tucanus - White-throated Toucan XC251458.mp3",
    "toucanB": "Ramphastos vitellinus - Channel-billed Toucan XC251457.mp3",
    "barbet": "Semnornis ramphastinus - Toucan Barbet XC251539.mp3",
    "macaw": "Ara militaris - Military Macaw XC250486.mp3",
    "scarlet": "Scarlet macaw 01.wav",
    "kookaburra": "Dacelo leachii - Blue-winged Kookaburra XC492215.mp3",
    "howler": "Monos Congo - Howler Monkeys.WAV",
}

# Single calls cut from a recording: call prefix (and recording name): (max calls, min s, max s, high-pass Hz)
CALLS = {
    "macaw": (8, 0.3, 3, 500),
    "scarlet": (6, 0.3, 3, 500),
    "kookaburra": (6, 0.5, 5, 400),
    "toucanA": (6, 0.3, 3, 400),
    "toucanB": (8, 0.3, 3, 400),
    "whistler": (10, 0.3, 3, 1200),
    "howler": (6, 1.5, 6, 120),
    "barbet": (6, 0.3, 3, 400),
}
