using UnrealBuildTool;
public class OpenSocietyTarget : TargetRules
{
    public OpenSocietyTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("OpenSociety");
    }
}
