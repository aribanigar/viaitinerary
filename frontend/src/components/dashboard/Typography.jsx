import React, { useState, useEffect } from "react";
import DashboardLayout from "./DashboardLayout";
import { Save, Loader2, Palette, Type, MessageCircle, Check, LayoutTemplate } from "lucide-react";
import LetterheadArt from "./LetterheadArt";
import { FOOTER_BOX, HEADER_BOX, LETTERHEAD_STYLES, footerShapes, headerShapes, letterheadOf } from "../../utils/letterhead";
import { useAuth } from "../../context/AuthContext";
import { fetchSettings, updateSettings } from "../../api/settings";
import Loader from "../common/Loader";
import { toast } from "react-toastify";
import FontPicker from "react-fontpicker-ts-lite";
import "react-fontpicker-ts-lite/dist/index.css";

const Typography = () => {
  const { token } = useAuth();
  const [fullSettings, setFullSettings] = useState(null);
  const [formData, setFormData] = useState({
    brandColor: "#F4A229",
    secondaryColor: "#0D2D2D",
    fontFamily: "Montserrat",
    letterhead: "wave",
    greetingMessage: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await fetchSettings(token);
        if (data) {
          setFullSettings(data); // Store complete settings
          setFormData({
            brandColor: data.brandColor || "#F4A229",
            secondaryColor: data.secondaryColor || "#0D2D2D",
            fontFamily: data.fontFamily || "Montserrat",
            letterhead: letterheadOf(data.letterhead),
            greetingMessage: data.greetingMessage || "",
          });
        }
      } catch (err) {
        console.error("Failed to load typography settings:", err);
      } finally {
        setLoading(false);
      }
    }
    if (token) loadSettings();
  }, [token]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      // Merge typography changes with full settings
      const payload = {
        ...fullSettings,
        ...formData,
      };
      console.log("Saving formData.fontFamily:", formData.fontFamily);
      console.log("Complete payload:", payload);
      await updateSettings(token, payload);
      toast.success("Typography settings saved successfully!");
    } catch (err) {
      console.error("Save failed:", err);
      toast.error(err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center min-h-[50vh]">
          <Loader text="Loading your typography settings..." />
        </div>
      );
    }

    return (
      <div className="max-w-5xl">
        <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center gap-2 mb-8 text-[#1b1b1b]">
            <Palette className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900">Brand Colors</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block ml-1">
                Primary Color
              </label>
              <div className="flex items-center gap-3 p-1.5 bg-slate-50 border border-slate-200 rounded-xl">
                <input
                  type="color"
                  name="brandColor"
                  value={formData.brandColor}
                  onChange={handleInputChange}
                  className="w-12 h-10 rounded-lg cursor-pointer bg-transparent border-none appearance-none [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-lg [&::-webkit-color-swatch]:border-none"
                />
                <span className="text-sm font-bold text-slate-600 uppercase tracking-wider pr-4">
                  {formData.brandColor}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block ml-1">
                Secondary Color
              </label>
              <div className="flex items-center gap-3 p-1.5 bg-slate-50 border border-slate-200 rounded-xl">
                <input
                  type="color"
                  name="secondaryColor"
                  value={formData.secondaryColor}
                  onChange={handleInputChange}
                  className="w-12 h-10 rounded-lg cursor-pointer bg-transparent border-none appearance-none [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-lg [&::-webkit-color-swatch]:border-none"
                />
                <span className="text-sm font-bold text-slate-600 uppercase tracking-wider pr-4">
                  {formData.secondaryColor}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-8 border-t border-slate-100">
            <div className="flex items-center gap-2 mb-2 text-[#1b1b1b]">
              <LayoutTemplate className="w-5 h-5" />
              <h2 className="text-lg font-bold text-slate-900">Letterhead Style</h2>
            </div>
            <p className="text-xs font-medium text-slate-400 mb-6">
              Header and footer on every page of the Signature (Package Options) PDF, in your two colours, with your logo and contacts.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {LETTERHEAD_STYLES.map(({ value, label }) => {
                const on = formData.letterhead === value;
                const { brandColor: p, secondaryColor: d } = formData;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, letterhead: value }))}
                    aria-pressed={on}
                    className={`text-left rounded-2xl border-2 p-2 transition-all ${on ? "border-slate-900 shadow-lg" : "border-slate-100 hover:border-slate-300"}`}
                  >
                    <div className="relative bg-white rounded-lg overflow-hidden border border-slate-100 aspect-[210/297]">
                      {value === "frame" && (
                        <div className="absolute inset-[2%] rounded-md pointer-events-none" style={{ border: `3px solid ${p}` }} />
                      )}
                      <div className="absolute top-0 inset-x-0" style={{ aspectRatio: `${HEADER_BOX.w} / ${HEADER_BOX.h}` }}>
                        <LetterheadArt shapes={headerShapes(value, p, d)} box={HEADER_BOX} />
                      </div>
                      <div className="absolute left-[10%] right-[10%] top-[18%] space-y-1.5">
                        <div className="h-8 rounded bg-slate-100" />
                        {[0, 1, 2, 3, 4].map((i) => (
                          <div key={i} className="h-1 rounded bg-slate-100" style={{ width: `${90 - i * 9}%` }} />
                        ))}
                      </div>
                      <div className="absolute bottom-0 inset-x-0" style={{ aspectRatio: `${FOOTER_BOX.w} / ${FOOTER_BOX.h}` }}>
                        <LetterheadArt shapes={footerShapes(value, p, d)} box={FOOTER_BOX} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-2 px-1">
                      <span className="text-xs font-black text-slate-800">{label}</span>
                      {on && <Check className="w-4 h-4 text-slate-900" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 pt-8 border-t border-slate-100">
            <div className="flex items-center gap-2 mb-8 text-[#1b1b1b]">
              <Type className="w-5 h-5" />
              <h2 className="text-lg font-bold text-slate-900">Font Family</h2>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block ml-1">
                  Select Google Font
                </label>

                {/* Manual Input - Temporary Workaround */}
                <input
                  type="text"
                  name="fontFamily"
                  value={formData.fontFamily}
                  onChange={handleInputChange}
                  placeholder="Enter Google Font name (e.g., Roboto, Open Sans)"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 font-bold focus:ring-2 focus:ring-[#e7f63c]/20 focus:border-[#e7f63c] outline-none transition-all"
                />
                <p className="text-[9px] text-slate-400 font-medium">
                  Type the exact Google Font name. Popular fonts: Montserrat,
                  Roboto, Open Sans, Lato, Poppins
                </p>

                {/* FontPicker - Currently Not Working */}
                {/* <div className="font-picker-container">
                  <FontPicker
                    defaultValue={formData.fontFamily}
                    onChange={(nextFont) => {
                      console.log(
                        "FontPicker onChange called with:",
                        nextFont,
                        typeof nextFont,
                      );
                      const newFont =
                        typeof nextFont === "string"
                          ? nextFont
                          : nextFont?.family || String(nextFont);
                      console.log("Updating fontFamily to:", newFont);
                      if (newFont) {
                        setFormData((prev) => {
                          console.log(
                            "Previous state:",
                            prev.fontFamily,
                            "New state:",
                            newFont,
                          );
                          return {
                            ...prev,
                            fontFamily: newFont,
                          };
                        });
                      }
                    }}
                  />
                </div>
                <style>{`
                  .font-picker-container .font-picker-display {
                    width: 100% !important;
                    background-color: #f9f9f9 !important;
                    border: 1px solid #e2e8f0 !important;
                    border-radius: 0.75rem !important;
                    padding: 0.75rem 1rem !important;
                    font-weight: 700 !important;
                    color: #1b1b1b !important;
                  }
                  .font-picker-container .font-picker-dropdown {
                    z-index: 50 !important;
                    border-radius: 0.75rem !important;
                    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1) !important;
                  }
                `}</style>
                <p className="text-[9px] text-slate-400 font-medium">
                  Note: The dropdown allows you to preview and select from
                  hundreds of Google Fonts.
                </p> */}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-8 border-t border-slate-100">
            <div className="flex items-center gap-2 mb-8 text-[#1b1b1b]">
              <MessageCircle className="w-5 h-5" />
              <h2 className="text-lg font-bold text-slate-900">
                Communication
              </h2>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-1.5">
                Greeting Message
              </label>
              <textarea
                name="greetingMessage"
                value={formData.greetingMessage}
                onChange={handleInputChange}
                placeholder="Enter your custom greeting message"
                rows={3}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 font-bold focus:ring-2 focus:ring-[#e7f63c]/20 focus:border-[#e7f63c] outline-none transition-all resize-vertical"
              />
              <p className="text-[9px] text-slate-400 font-medium">
                Use {"{agencyName}"} to dynamically insert your agency name
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 leading-tight">
            Typography & Branding
          </h1>
          <p className="text-slate-400 font-medium mt-1">
            Customize your brand colors for itineraries and client
            communication.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full md:w-auto flex items-center justify-center gap-2 bg-[#e7f63c] text-[#181c22] px-6 py-3 rounded-xl font-bold shadow-lg shadow-[#e7f63c]/40 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Save Changes
            </>
          )}
        </button>
      </div>

      {renderContent()}
    </DashboardLayout>
  );
};

export default Typography;
