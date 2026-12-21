using UnrealBuildTool;
public class OpenSocietyEditorTarget : TargetRules
{
    public OpenSocietyEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("OpenSociety");
    }
}
