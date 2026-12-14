import { describe, it, expect } from "vitest";
import {
  prepareTemplateData,
  hydrateFormFromTemplate,
} from "../src/utils/templateHydration.js";

describe("Template Hydration & Sequential Loading (Valentina Marmi regression)", () => {
  it("strips obsolete global fields and normalizes digitalResource format & activity types", () => {
    const cleanDr = prepareTemplateData(
      {
        "recordInformation.id": "DR_SK737_LP",
        "recordInformation.country": "Germany",
        language: ["de"],
        format: "model/gltf-binary",
      },
      "digitalResource",
    );
    expect(cleanDr["recordInformation.country"]).toBeUndefined();
    expect(cleanDr["language"]).toBeUndefined();
    expect(cleanDr["format"]).toEqual(["model/gltf-binary"]);

    const cleanAct = prepareTemplateData(
      {
        "recordInformation.id": "ACT_SK737",
        eventType: "Digitisation",
      },
      "activity",
    );
    expect(cleanAct["activityType"]).toBe("Digitisation");
    expect(cleanAct["eventType"]).toBe("Digitisation");
  });

  it("completely resets previous template values when loading a second template sequentially", () => {
    const mockComp = {
      isEditing: true,
      editIndex: 2,
      form: {
        "recordInformation.id": "SK_736_HA",
        "recordInformation.creation.date": "2025-01-30",
        relations: [{ targetId: "DR_SK736_HP", type: "isRepresentedBy" }],
        provenance: "Old provenance from SK 736",
        consistsOf: [{ dapId: "DAP-2", methods: "Old SK 736 capture" }],
      },
      resetForm() {
        this.form["recordInformation.id"] = "";
        this.form["recordInformation.creation.date"] = "";
        this.form.relations = [];
        this.form.provenance = "";
        this.form.consistsOf = [];
        this.isEditing = false;
        this.editIndex = null;
      },
    };

    // Load SK 737 template that intentionally omits creation.date, relations, provenance, consistsOf
    const ok = hydrateFormFromTemplate(
      mockComp,
      {
        "recordInformation.id": "SK_737_HA",
        "appellation.name": [{ _value: "Mynno Stele", "appellation.name#lang": "en" }],
      },
      "heritageAssetIdentification",
    );

    expect(ok).toBe(true);
    expect(mockComp.isEditing).toBe(false);
    expect(mockComp.editIndex).toBeNull();
    expect(mockComp.form["recordInformation.id"]).toBe("SK_737_HA");
    expect(mockComp.form["recordInformation.creation.date"]).toBe("");
    expect(mockComp.form.relations).toEqual([]);
    expect(mockComp.form.provenance).toBe("");
    expect(mockComp.form.consistsOf).toEqual([]);
  });
});
