using UnrealBuildTool;
public class OpenSociety : ModuleRules
{
    public OpenSociety(ReadOnlyTargetRules target) : base(target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new [] {
            "Core", "CoreUObject", "Engine", "InputCore", "HTTP", "Json",
            "WebSockets", "ProceduralMeshComponent"
        });
    }
}
