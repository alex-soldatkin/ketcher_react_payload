import { IKetMonomerTemplate } from "../types/ketProtocol";

export const STANDARD_TEMPLATES: Record<string, IKetMonomerTemplate> = {
    // === RIBOSE (RNA Sugar) ===
    "R___Ribose": {
        "type": "monomerTemplate",
        "atoms": [
            {"label": "O", "location": [-1.1017, -1.0663, 0]},
            {"label": "C", "location": [-0.5897, 0.3436, 0], "stereoLabel": "abs"},
            {"label": "C", "location": [0.0809, -1.9889, 0], "stereoLabel": "abs"},
            {"label": "C", "location": [0.9095, 0.2924, 0], "stereoLabel": "abs"},
            {"label": "C", "location": [1.3239, -1.1493, 0], "stereoLabel": "abs"},
            {"label": "O", "location": [1.8285, 1.4755, 0]},
            {"label": "O", "location": [2.4518, -1.5589, 0]},
            {"label": "C", "location": [-1.431, 1.5834, 0]},
            {"label": "O", "location": [0.0399, -3.1881, 0]},
            {"label": "O", "location": [-2.9279, 1.4755, 0]},
            {"label": "H", "location": [-3.6017, 2.4684, 0]},
            {"label": "H", "location": [3.0174, 1.3125, 0]}
        ],
        "bonds": [
            {"type": 1, "atoms": [0, 1]},
            {"type": 1, "atoms": [0, 2]},
            {"type": 1, "atoms": [1, 3]},
            {"type": 1, "atoms": [1, 7], "stereo": 6},
            {"type": 1, "atoms": [2, 4]},
            {"type": 1, "atoms": [2, 8], "stereo": 6},
            {"type": 1, "atoms": [3, 4]},
            {"type": 1, "atoms": [3, 5], "stereo": 1},
            {"type": 1, "atoms": [4, 6], "stereo": 1},
            {"type": 1, "atoms": [5, 11]},
            {"type": 1, "atoms": [7, 9]},
            {"type": 1, "atoms": [9, 10]}
        ],
        "class": "Sugar",
        "classHELM": "RNA",
        "id": "R___Ribose",
        "fullName": "Ribose",
        "alias": "R",
        "attachmentPoints": [
            {"attachmentAtom": 9, "leavingGroup": {"atoms": [10]}, "type": "left"}, // 5'
            {"attachmentAtom": 5, "leavingGroup": {"atoms": [11]}, "type": "right"}, // 3'
            {"attachmentAtom": 2, "leavingGroup": {"atoms": [8]}, "type": "side"} // Base
        ],
        "naturalAnalogShort": "R"
    },

    // === DEOXYRIBOSE (DNA Sugar) ===
    "dR___Deoxy-Ribose": {
        "type": "monomerTemplate",
        "atoms": [
            {"label": "O", "location": [-1.1017, -1.0663, 0]},
            {"label": "C", "location": [-0.5897, 0.3436, 0], "stereoLabel": "abs"},
            {"label": "C", "location": [0.0809, -1.9889, 0], "stereoLabel": "abs"},
            {"label": "C", "location": [0.9095, 0.2924, 0], "stereoLabel": "abs"},
            {"label": "C", "location": [1.3239, -1.1493, 0], "stereoLabel": "abs"},
            {"label": "O", "location": [1.8285, 1.4755, 0]},
            {"label": "O", "location": [2.4518, -1.5589, 0]},
            {"label": "C", "location": [-1.431, 1.5834, 0]},
            {"label": "O", "location": [-2.9279, 1.4755, 0]},
            {"label": "H", "location": [-3.6017, 2.4684, 0]},
            {"label": "H", "location": [3.0174, 1.3125, 0]}
        ],
        "bonds": [
            {"type": 1, "atoms": [0, 1]},
            {"type": 1, "atoms": [0, 2]},
            {"type": 1, "atoms": [1, 3]},
            {"type": 1, "atoms": [1, 7], "stereo": 6},
            {"type": 1, "atoms": [2, 4]},
            {"type": 1, "atoms": [3, 4]},
            {"type": 1, "atoms": [3, 5], "stereo": 1},
            {"type": 1, "atoms": [4, 6], "stereo": 1},
            {"type": 1, "atoms": [5, 10]},
            {"type": 1, "atoms": [7, 8]},
            {"type": 1, "atoms": [8, 9]}
        ],
        "class": "Sugar",
        "classHELM": "DNA",
        "id": "dR___Deoxy-Ribose",
        "fullName": "Deoxy-Ribose",
        "alias": "dR",
        "attachmentPoints": [
            {"attachmentAtom": 8, "leavingGroup": {"atoms": [9]}, "type": "left"},
            {"attachmentAtom": 5, "leavingGroup": {"atoms": [10]}, "type": "right"},
            {"attachmentAtom": 2, "leavingGroup": {"atoms": []}, "type": "side"}
        ],
        "naturalAnalogShort": "dR"
    },

    // === PHOSPHATE ===
    "P___Phosphate": {
        "type": "monomerTemplate",
        "atoms": [
            {"label": "P", "location": [-0.2399, 0, 0]},
            {"label": "O", "location": [-1.4399, 0, 0]},
            {"label": "O", "location": [0.3598, -1.0394, 0]},
            {"label": "O", "location": [0.9601, 0, 0]},
            {"label": "O", "location": [0.3598, 1.0394, 0]}
        ],
        "bonds": [
            {"type": 1, "atoms": [0, 1]},
            {"type": 2, "atoms": [0, 2]},
            {"type": 1, "atoms": [0, 3]},
            {"type": 1, "atoms": [0, 4]}
        ],
        "class": "Phosphate",
        "classHELM": "RNA",
        "id": "P___Phosphate",
        "fullName": "Phosphate",
        "alias": "P",
        "attachmentPoints": [
            {"attachmentAtom": 0, "leavingGroup": {"atoms": [1]}, "type": "left"},
            {"attachmentAtom": 0, "leavingGroup": {"atoms": [3]}, "type": "right"}
        ],
        "naturalAnalogShort": "P"
    },

    // === ADENINE ===
    "A___Adenine": {
        "type": "monomerTemplate",
        "atoms": [
            {"label": "C", "location": [1.0354, 0.2498, 0]},
            {"label": "C", "location": [-0.0792, -0.754, 0]},
            {"label": "C", "location": [-1.5057, -0.2906, 0]},
            {"label": "N", "location": [-1.8177, 1.1766, 0]},
            {"label": "C", "location": [-0.7031, 2.1804, 0]},
            {"label": "N", "location": [0.7235, 1.717, 0]},
            {"label": "N", "location": [-2.3871, -1.5034, 0]},
            {"label": "C", "location": [-1.5053, -2.7168, 0]},
            {"label": "N", "location": [-0.0787, -2.2532, 0]},
            {"label": "N", "location": [2.1768, -0.1209, 0]},
            {"label": "H", "location": [-3.5871, -1.5034, 0]}
        ],
        "bonds": [
            {"type": 1, "atoms": [0, 9]},
            {"type": 2, "atoms": [0, 5]},
            {"type": 1, "atoms": [0, 1]},
            {"type": 1, "atoms": [8, 1]},
            {"type": 2, "atoms": [1, 2]},
            {"type": 1, "atoms": [6, 2]},
            {"type": 1, "atoms": [2, 3]},
            {"type": 2, "atoms": [3, 4]},
            {"type": 1, "atoms": [4, 5]},
            {"type": 1, "atoms": [6, 7]},
            {"type": 1, "atoms": [6, 10]},
            {"type": 2, "atoms": [7, 8]}
        ],
        "class": "Base",
        "classHELM": "RNA",
        "id": "A___Adenine",
        "fullName": "Adenine",
        "alias": "A",
        "attachmentPoints": [
            {"attachmentAtom": 6, "leavingGroup": {"atoms": [10]}, "type": "left"}
        ],
        "naturalAnalogShort": "A"
    },

    // === GUANINE ===
    "G___Guanine": {
        "type": "monomerTemplate",
        "atoms": [
            {"label": "C", "location": [1.0354, 0.2498, 0]},
            {"label": "C", "location": [-0.0792, -0.754, 0]},
            {"label": "C", "location": [-1.5057, -0.2906, 0]},
            {"label": "N", "location": [-1.8177, 1.1766, 0]},
            {"label": "C", "location": [-0.7031, 2.1804, 0]},
            {"label": "N", "location": [0.7235, 1.717, 0]},
            {"label": "N", "location": [-2.3871, -1.5034, 0]},
            {"label": "C", "location": [-1.5053, -2.7168, 0]},
            {"label": "N", "location": [-0.0787, -2.2532, 0]},
            {"label": "O", "location": [2.1768, -0.1209, 0]},
            {"label": "N", "location": [-0.9527, 3.3542, 0]},
            {"label": "H", "location": [-3.5871, -1.5034, 0]}
        ],
        "bonds": [
            {"type": 2, "atoms": [0, 9]},
            {"type": 1, "atoms": [0, 5]},
            {"type": 1, "atoms": [0, 1]},
            {"type": 1, "atoms": [8, 1]},
            {"type": 2, "atoms": [1, 2]},
            {"type": 1, "atoms": [6, 2]},
            {"type": 1, "atoms": [2, 3]},
            {"type": 2, "atoms": [3, 4]},
            {"type": 1, "atoms": [4, 5]},
            {"type": 1, "atoms": [4, 10]},
            {"type": 1, "atoms": [6, 7]},
            {"type": 1, "atoms": [6, 11]},
            {"type": 2, "atoms": [7, 8]}
        ],
        "class": "Base",
        "classHELM": "RNA",
        "id": "G___Guanine",
        "fullName": "Guanine",
        "alias": "G",
        "attachmentPoints": [
            {"attachmentAtom": 6, "leavingGroup": {"atoms": [11]}, "type": "left"}
        ],
        "naturalAnalogShort": "G"
    },

    // === CYTOSINE (Inferred from standard structure if not in file, but I will provide standard) ===
    "C___Cytosine": {
        "type": "monomerTemplate",
        "atoms": [
            {"label": "N", "location": [0.9328, -0.2223, 0]},
            {"label": "C", "location": [0.0353, -1.1199, 0]},
            {"label": "N", "location": [-1.2291, -0.7812, 0]},
            {"label": "C", "location": [-1.5847, 0.4491, 0]},
            {"label": "C", "location": [-0.6974, 1.3508, 0]},
            {"label": "C", "location": [0.5654, 1.011, 0]},
            {"label": "O", "location": [0.352, -2.2855, 0]},
            {"label": "N", "location": [1.4469, 1.897, 0]},
            {"label": "H", "location": [-1.868, -1.4116, 0]}
        ],
        "bonds": [
             {"type": 1, "atoms": [0, 1]},
             {"type": 1, "atoms": [1, 2]},
             {"type": 1, "atoms": [2, 3]},
             {"type": 2, "atoms": [3, 4]},
             {"type": 1, "atoms": [4, 5]},
             {"type": 2, "atoms": [5, 0]},
             {"type": 2, "atoms": [1, 6]},
             {"type": 1, "atoms": [5, 7]},
             {"type": 1, "atoms": [2, 8]}
        ],
        "class": "Base",
        "classHELM": "RNA",
        "id": "C___Cytosine",
        "fullName": "Cytosine",
        "alias": "C",
        "attachmentPoints": [
            {"attachmentAtom": 2, "leavingGroup": {"atoms": [8]}, "type": "left"}
        ],
        "naturalAnalogShort": "C"
    },

        // === THYMINE ===
    "T___Thymine": {
         "type": "monomerTemplate",
         "atoms": [
            {"label": "N", "location": [1.02, -0.23, 0]},
            {"label": "C", "location": [0.12, -1.13, 0]},
            {"label": "N", "location": [-1.15, -0.79, 0]},
            {"label": "C", "location": [-1.5, 0.45, 0]},
            {"label": "C", "location": [-0.61, 1.35, 0]},
            {"label": "C", "location": [0.65, 1.01, 0]},
            {"label": "O", "location": [0.44, -2.29, 0]},
            {"label": "O", "location": [-2.67, 0.76, 0]},
            {"label": "C", "location": [1.63, 1.99, 0]},
            {"label": "H", "location": [-1.79, -1.42, 0]}
         ],
         "bonds": [
            {"type": 1, "atoms": [0, 1]},
            {"type": 1, "atoms": [1, 2]},
            {"type": 1, "atoms": [2, 3]},
            {"type": 1, "atoms": [3, 4]},
            {"type": 2, "atoms": [4, 5]},
            {"type": 1, "atoms": [5, 0]},
            {"type": 2, "atoms": [1, 6]},
            {"type": 2, "atoms": [3, 7]},
            {"type": 1, "atoms": [5, 8]},
            {"type": 1, "atoms": [2, 9]}
         ],
        "class": "Base",
        "classHELM": "DNA",
        "id": "T___Thymine",
        "fullName": "Thymine",
        "alias": "T",
        "attachmentPoints": [
            {"attachmentAtom": 2, "leavingGroup": {"atoms": [9]}, "type": "left"}
        ],
        "naturalAnalogShort": "T"
    },

    // === URACIL ===
    "U___Uracil": {
         "type": "monomerTemplate",
         "atoms": [
            {"label": "N", "location": [1.02, -0.23, 0]},
            {"label": "C", "location": [0.12, -1.13, 0]},
            {"label": "N", "location": [-1.15, -0.79, 0]},
            {"label": "C", "location": [-1.5, 0.45, 0]},
            {"label": "C", "location": [-0.61, 1.35, 0]},
            {"label": "C", "location": [0.65, 1.01, 0]},
            {"label": "O", "location": [0.44, -2.29, 0]},
            {"label": "O", "location": [-2.67, 0.76, 0]},
            {"label": "H", "location": [-1.79, -1.42, 0]}
         ],
         "bonds": [
            {"type": 1, "atoms": [0, 1]},
            {"type": 1, "atoms": [1, 2]},
            {"type": 1, "atoms": [2, 3]},
            {"type": 1, "atoms": [3, 4]},
            {"type": 2, "atoms": [4, 5]},
            {"type": 1, "atoms": [5, 0]},
            {"type": 2, "atoms": [1, 6]},
            {"type": 2, "atoms": [3, 7]},
            {"type": 1, "atoms": [2, 8]}
         ],
        "class": "Base",
        "classHELM": "RNA",
        "id": "U___Uracil",
        "fullName": "Uracil",
        "alias": "U",
        "attachmentPoints": [
            {"attachmentAtom": 2, "leavingGroup": {"atoms": [8]}, "type": "left"}
        ],
        "naturalAnalogShort": "U"
    },
    
    // === CHEMS / PEPTIDES Defaults ===
    // If needed we can add generic CHEM template
};
