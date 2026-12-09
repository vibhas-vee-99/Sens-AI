"use client";

import { useState, useRef } from "react";
import { createPortal, flushSync } from "react-dom";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Download,
  Edit,
  Loader2,
  Monitor,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import MDEditor from "@uiw/react-md-editor";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { createResumeVersion, saveResume } from "@/actions/resume";
import { EntryForm } from "./entry-form";
import { useUser } from "@clerk/nextjs";
import { entriesToMarkdown } from "@/app/lib/helper";
import { resumeSchema } from "@/app/lib/schema";

export default function ResumeBuilder({ initialContent, versionId, versions }) {
  const router = useRouter();
  const [versionName, setVersionName] = useState("");
  const [activeTab, setActiveTab] = useState(initialContent ? "preview" : "edit");
  const [previewContent, setPreviewContent] = useState(initialContent ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const lastFormMarkdown = useRef("");
  const { user } = useUser();
  const [resumeMode, setResumeMode] = useState("preview");

  const {
    control,
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resumeSchema),
    defaultValues: {
      contactInfo: {},
      summary: "",
      skills: "",
      experience: [],
      education: [],
      projects: [],
    },
  });

  const getContactMarkdown = (contactInfo) => {
    const parts = [];
    if (contactInfo.email) parts.push(`📧 ${contactInfo.email}`);
    if (contactInfo.mobile) parts.push(`📱 ${contactInfo.mobile}`);
    if (contactInfo.linkedin)
      parts.push(`💼 [LinkedIn](${contactInfo.linkedin})`);
    if (contactInfo.twitter) parts.push(`🐦 [Twitter](${contactInfo.twitter})`);

    return parts.length > 0
      ? `## <div align="center">${user?.fullName ?? ""}</div>
        \n\n<div align="center">\n\n${parts.join(" | ")}\n\n</div>`
      : "";
  };

  const getCombinedContent = ({ contactInfo, summary, skills, experience, education, projects }) => {
    return [
      getContactMarkdown(contactInfo),
      summary && `## Professional Summary\n\n${summary}`,
      skills && `## Skills\n\n${skills}`,
      entriesToMarkdown(experience, "Work Experience"),
      entriesToMarkdown(education, "Education"),
      entriesToMarkdown(projects, "Projects"),
    ]
      .filter(Boolean)
      .join("\n\n");
  };

  const [printContent, setPrintContent] = useState(null);

  const contentFromForm = (values) => {
    const markdown = getCombinedContent(values);
    if (markdown === lastFormMarkdown.current) return previewContent;
    lastFormMarkdown.current = markdown;
    setPreviewContent(markdown);
    return markdown;
  };

  const generatePDF = () => {
    const content = activeTab === "edit" ? contentFromForm(getValues()) : previewContent;
    if (!content?.trim()) {
      toast.error("Add some résumé content before exporting.");
      return;
    }
    try {
      flushSync(() => setPrintContent(content));
      window.addEventListener("afterprint", () => setPrintContent(null), { once: true });
      window.print();
    } catch {
      setPrintContent(null);
      toast.error("Couldn’t open the print dialog. Try again.");
    }
  };

  const changeTab = (tab) => {
    if (activeTab === "edit" && tab === "preview") contentFromForm(getValues());
    setActiveTab(tab);
  };

  const persistContent = async (content) => {
    if (savingRef.current) return;
    if (!content?.trim()) {
      toast.error("Add some résumé content before saving.");
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      await saveResume(content, versionId);
      toast.success("Résumé saved.");
    } catch {
      toast.error("Couldn’t save your résumé. Your edits are still here. Try again.");
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const duplicateVersion = async (event) => {
    event.preventDefault();
    if (savingRef.current) return;
    const content = activeTab === "edit" ? contentFromForm(getValues()) : previewContent;
    savingRef.current = true;
    setIsSaving(true);
    try {
      const copy = await createResumeVersion(versionName, content);
      if (copy.error) toast.error(copy.error);
      else {
        toast.success("Résumé version created.");
        router.push("/resume?version=" + encodeURIComponent(copy.id));
      }
    } catch {
      toast.error("Couldn’t create the version. Try again.");
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const saveForm = handleSubmit(
    (values) => persistContent(contentFromForm(values)),
    () => toast.error("Check the highlighted fields before saving.")
  );

  return (
    <div data-color-mode="dark" className="space-y-4">
      <div className="flex flex-col md:flex-row justify-between items-center gap-2">
        <h1 className="font-bold gradient-title text-5xl md:text-6xl">
          Resume Builder
        </h1>
        <div className="grid w-full grid-cols-2 gap-2 md:w-auto">
          <Button
            variant="destructive"
            onClick={activeTab === "edit" ? saveForm : () => persistContent(previewContent)}
            disabled={isSaving}
          >
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save
              </>
            )}
          </Button>
          <Button onClick={generatePDF}>
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
        </div>
      </div>

      <div className="grid items-end gap-4 rounded-xl border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <label className="grid gap-1 text-sm font-medium">Editing version
          <select value={versionId || ""} disabled={isSaving} className="h-9 w-full min-w-0 rounded-md border bg-background px-2"
            onChange={event => router.push(event.target.value ? "/resume?version=" + encodeURIComponent(event.target.value) : "/resume")}>
            <option value="">Main résumé</option>
            {versions.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </label>
        <form onSubmit={duplicateVersion} className="grid items-end gap-2 lg:grid-cols-[minmax(0,1fr)_auto]">
          <label className="grid gap-1 text-sm font-medium">New version name
            <Input value={versionName} required maxLength={80} placeholder="e.g. Backend Engineer"
              onChange={event => setVersionName(event.target.value)} />
          </label>
          <Button type="submit" variant="outline" disabled={isSaving || !versionName.trim()}>Save as copy</Button>
        </form>
      </div>

      <Tabs value={activeTab} onValueChange={changeTab}>
        <TabsList>
          <TabsTrigger value="edit">Form</TabsTrigger>
          <TabsTrigger value="preview">Markdown</TabsTrigger>
        </TabsList>

        <TabsContent value="edit">
          <form onSubmit={saveForm} className="space-y-8">
            {/* Contact Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Contact Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-lg bg-muted/50">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Email</label>
                  <Input
                    {...register("contactInfo.email")}
                    type="email"
                    placeholder="your@email.com"
                    error={errors.contactInfo?.email}
                  />
                  {errors.contactInfo?.email && (
                    <p className="text-sm text-red-500">
                      {errors.contactInfo.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Mobile Number</label>
                  <Input
                    {...register("contactInfo.mobile")}
                    type="tel"
                    placeholder="+1 234 567 8900"
                  />
                  {errors.contactInfo?.mobile && (
                    <p className="text-sm text-red-500">
                      {errors.contactInfo.mobile.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">LinkedIn URL</label>
                  <Input
                    {...register("contactInfo.linkedin")}
                    type="url"
                    placeholder="https://linkedin.com/in/your-profile"
                  />
                  {errors.contactInfo?.linkedin && (
                    <p className="text-sm text-red-500">
                      {errors.contactInfo.linkedin.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    Twitter/X Profile
                  </label>
                  <Input
                    {...register("contactInfo.twitter")}
                    type="url"
                    placeholder="https://twitter.com/your-handle"
                  />
                  {errors.contactInfo?.twitter && (
                    <p className="text-sm text-red-500">
                      {errors.contactInfo.twitter.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Professional Summary</h3>
              <Controller
                name="summary"
                control={control}
                render={({ field }) => (
                  <Textarea
                    {...field}
                    className="h-32"
                    placeholder="Write a compelling professional summary..."
                    error={errors.summary}
                  />
                )}
              />
              {errors.summary && (
                <p className="text-sm text-red-500">{errors.summary.message}</p>
              )}
            </div>

            {/* Skills */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Skills</h3>
              <Controller
                name="skills"
                control={control}
                render={({ field }) => (
                  <Textarea
                    {...field}
                    className="h-32"
                    placeholder="List your key skills..."
                    error={errors.skills}
                  />
                )}
              />
              {errors.skills && (
                <p className="text-sm text-red-500">{errors.skills.message}</p>
              )}
            </div>

            {/* Experience */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Work Experience</h3>
              <Controller
                name="experience"
                control={control}
                render={({ field }) => (
                  <EntryForm
                    type="Experience"
                    entries={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
              {errors.experience && (
                <p className="text-sm text-red-500">
                  {errors.experience.message}
                </p>
              )}
            </div>

            {/* Education */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Education</h3>
              <Controller
                name="education"
                control={control}
                render={({ field }) => (
                  <EntryForm
                    type="Education"
                    entries={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
              {errors.education && (
                <p className="text-sm text-red-500">
                  {errors.education.message}
                </p>
              )}
            </div>

            {/* Projects */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Projects</h3>
              <Controller
                name="projects"
                control={control}
                render={({ field }) => (
                  <EntryForm
                    type="Project"
                    entries={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
              {errors.projects && (
                <p className="text-sm text-red-500">
                  {errors.projects.message}
                </p>
              )}
            </div>
          </form>
        </TabsContent>

        <TabsContent value="preview">
          {activeTab === "preview" && (
            <Button
              variant="link"
              type="button"
              className="mb-2"
              onClick={() =>
                setResumeMode(resumeMode === "preview" ? "edit" : "preview")
              }
            >
              {resumeMode === "preview" ? (
                <>
                  <Edit className="h-4 w-4" />
                  Edit Resume
                </>
              ) : (
                <>
                  <Monitor className="h-4 w-4" />
                  Show Preview
                </>
              )}
            </Button>
          )}

          {activeTab === "preview" && resumeMode !== "preview" && (
            <div className="flex p-3 gap-2 items-center border-2 border-yellow-600 text-yellow-600 rounded mb-2">
              <AlertTriangle className="h-5 w-5" />
              <span className="text-sm">
                You will lose editied markdown if you update the form data.
              </span>
            </div>
          )}
          <div className="border rounded-lg">
            <MDEditor
              value={previewContent}
              onChange={setPreviewContent}
              height={800}
              preview={resumeMode}
            />
          </div>
        </TabsContent>
      </Tabs>
      {printContent !== null && createPortal(
        <div id="resume-print" data-color-mode="light">
          <style>{`
            #resume-print { display: none; }
            @media print {
              @page { margin: 15mm; }
              body > :not(#resume-print) { display: none !important; }
              #resume-print { display: block; background: white; color: black; }
              #resume-print h2, #resume-print h3 { break-after: avoid; }
            }
          `}</style>
          <MDEditor.Markdown source={printContent} style={{ color: "black", background: "white" }} />
        </div>,
        document.body
      )}
    </div>
  );
}