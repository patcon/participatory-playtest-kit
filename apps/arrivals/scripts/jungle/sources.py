from typing import NamedTuple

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



class Calls(NamedTuple):
    max_calls: int
    min_s: float
    max_s: float
    highpass_hz: float


CALLS = {
    "macaw": Calls(8, 0.3, 3, 500),
    "scarlet": Calls(6, 0.3, 3, 500),
    "kookaburra": Calls(6, 0.5, 5, 400),
    "toucanA": Calls(6, 0.3, 3, 400),
    "toucanB": Calls(8, 0.3, 3, 400),
    "whistler": Calls(10, 0.3, 3, 1200),
    "howler": Calls(6, 1.5, 6, 120),
    "barbet": Calls(6, 0.3, 3, 400),
}
