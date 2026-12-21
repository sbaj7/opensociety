using UnrealBuildTool;
public class OpenSocietyServerTarget : TargetRules
{
    public OpenSocietyServerTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Server;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("OpenSociety");
    }
}
