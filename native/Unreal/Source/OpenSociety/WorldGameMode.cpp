#include "WorldGameMode.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Engine/DirectionalLight.h"
#include "Engine/Engine.h"
#include "Components/LightComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "HttpModule.h"
#include "Interfaces/IHttpResponse.h"
#include "IWebSocket.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/ConfigCacheIni.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/JsonSerializer.h"
#include "WebSocketsModule.h"

namespace
{
using FObj = TSharedPtr<FJsonObject>;
using FList = TArray<TSharedPtr<FJsonValue>>;

FObj ParseObject(const FString& Text)
{
    FObj Result;
    const auto Reader = TJsonReaderFactory<>::Create(Text);
    if (!FJsonSerializer::Deserialize(Reader, Result)) return nullptr;
    return Result;
}

FVector WorldPosition(const FObj& Data)
{
    return FVector(-Data->GetNumberField(TEXT("z")), Data->GetNumberField(TEXT("x")), 0) * 100;
}

AActor* Group(UWorld* World)
{
    auto* Actor = World->SpawnActor<AActor>();
    auto* Root = NewObject<USceneComponent>(Actor);
    Actor->SetRootComponent(Root);
    Root->RegisterComponent();
    return Actor;
}

void Status(const FString& Text)
{
    if (GEngine) GEngine->AddOnScreenDebugMessage(1701, 6.f, FColor::Cyan, Text);
}
}

AWorldGameMode::AWorldGameMode()
{
    PlayerControllerClass = AWorldDriver::StaticClass();
    DefaultPawnClass = nullptr;
    bStartPlayersAsSpectators = true;
}

AWorldDriver::AWorldDriver()
{
    bAutoManageActiveCameraTarget = false;
}

void AWorldDriver::BeginPlay()
{
    Super::BeginPlay();
    if (!IsLocalController() || GetNetMode() == NM_DedicatedServer) return;
    Origin = TEXT("https://opensociety.opencivilization.workers.dev");
    GConfig->GetString(TEXT("OpenSociety"), TEXT("Origin"), Origin, GGameIni);
    FParse::Value(FCommandLine::Get(), TEXT("WorldOrigin="), Origin);
    Origin.RemoveFromEnd(TEXT("/"));

    Shapes.Add(TEXT("box"),LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cube.Cube")));
    Shapes.Add(TEXT("sphere"),LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Sphere.Sphere")));
    Shapes.Add(TEXT("cylinder"),LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cylinder.Cylinder")));
    Base = LoadObject<UMaterialInterface>(nullptr,TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    District = Group(GetWorld());
    auto* Sun = GetWorld()->SpawnActor<ADirectionalLight>();
    auto* Light = Sun->GetLightComponent();
    Light->SetMobility(EComponentMobility::Movable);
    Sun->SetActorRotation(FRotator(-48,32,0));
    Light->SetIntensity(10.f);
    Light->SetLightColor(FLinearColor(1,.88f,.75f));
    Chase = GetWorld()->SpawnActor<ACameraActor>();
    Chase->GetCameraComponent()->bConstrainAspectRatio = false;
    Chase->GetCameraComponent()->SetFieldOfView(75);
    SetViewTarget(Chase.Get());
    SetInputMode(FInputModeGameOnly());
    bStream=!FParse::Param(FCommandLine::Get(),TEXT("NoStreamTiles"));
    FetchCity();
    Connect();
}

void AWorldDriver::EndPlay(const EEndPlayReason::Type Reason)
{
    if (Pending) { Pending->OnProcessRequestComplete().Unbind(); Pending->CancelRequest(); }
    if (Socket) { Socket->OnMessage().RemoveAll(this); Socket->Close(); Socket.Reset(); }
    for (auto& Pair : Bodies) if (Pair.Value.Actor.IsValid()) Pair.Value.Actor->Destroy();
    if (District.IsValid()) District->Destroy();
    if (Chase.IsValid()) Chase->Destroy();
    for (auto& Pair:Exhibits) if(Pair.Value.IsValid()) Pair.Value->Destroy();
    Super::EndPlay(Reason);
}

void AWorldDriver::FetchCity()
{
    Pending = FHttpModule::Get().CreateRequest();
    Pending->SetURL(Origin + TEXT("/city.json"));
    Pending->SetVerb(TEXT("GET"));
    Pending->OnProcessRequestComplete().BindUObject(this,&AWorldDriver::OnCity);
    RetryMapAt = FPlatformTime::Seconds()+15;
    if (!Pending->ProcessRequest()) Pending.Reset();
}

void AWorldDriver::OnCity(FHttpRequestPtr Request,FHttpResponsePtr Response,bool Ok)
{
    Pending.Reset();
    if (Ok && Response && Response->GetResponseCode()==200)
    {
        const auto Data = ParseObject(Response->GetContentAsString());
        if (Data && Data->HasTypedField<EJson::Array>(TEXT("lots")) &&
            Data->HasTypedField<EJson::Array>(TEXT("roads"))) { BuildCity(Data); return; }
    }
    Status(TEXT("Map unavailable. Retrying."));
}

void AWorldDriver::Connect()
{
    if (Socket) { Socket->OnMessage().RemoveAll(this); Socket->Close(); }
    FString URL = Origin;
    URL.RemoveFromStart(TEXT("http"));
    URL = FString(TEXT("ws"))+URL+TEXT("/play");
    Socket = FModuleManager::LoadModuleChecked<FWebSocketsModule>(TEXT("WebSockets")).CreateWebSocket(URL);
    Socket->OnMessage().AddUObject(this,&AWorldDriver::Receive);
    LastControls.Empty();
    ReconnectAt = FPlatformTime::Seconds()+6;
    Socket->Connect();
}

void AWorldDriver::Receive(const FString& Message)
{
    const auto Data = ParseObject(Message);
    if (!Data) return;
    if (Data->TryGetStringField(TEXT("self"), Self))
    {
        Modules.Reset();
        Chosen.Reset();
        for (const auto& V:Data->GetArrayField(TEXT("modules")))
            Modules.Add(V->AsObject()->GetStringField(TEXT("id")),V->AsObject());
        for (const auto& V:Data->GetArrayField(TEXT("snapshot")))
        {
            int32 Lot = V->AsObject()->GetIntegerField(TEXT("lot"));
            Edits.Add(Lot,V->AsObject()); RenderLot(Lot);
        }
        Status(TEXT("Connected | WASD drive | Space brake | V change model | R reset | E interact"));
    }
    const FObj* Obj = nullptr;
    if (Data->TryGetObjectField(TEXT("module"),Obj))
    {
        Modules.Add((*Obj)->GetStringField(TEXT("id")),*Obj);
        Status(TEXT("New model available. Press V to switch."));
    }
    if (Data->TryGetObjectField(TEXT("edit"),Obj))
    {
        int32 Lot = (*Obj)->GetIntegerField(TEXT("lot"));
        Edits.Add(Lot,*Obj); RenderLot(Lot);
    }
    const FList* Frames=nullptr;
    if(Data->TryGetArrayField(TEXT("frames"),Frames))
    {
        TSet<FString> Visible;
        for(const auto& V:*Frames)
        {
            auto Frame=V->AsObject();
            FString Id=Frame->GetStringField(TEXT("id"));
            Visible.Add(Id);
            auto& Exhibit=Exhibits.FindOrAdd(Id);
            if(!Exhibit.IsValid()) Exhibit=Group(GetWorld());
            Exhibit->SetActorLocation(WorldPosition(Frame));
            UpdateParts(Exhibit.Get(),Frame);
            FString HudText;
            if(Frame->TryGetStringField(TEXT("hud"),HudText) && !HudText.IsEmpty() && GEngine)
                GEngine->AddOnScreenDebugMessage(1702,.35f,FColor::White,HudText);
        }
        for(auto It=Exhibits.CreateIterator();It;++It)
            if(!Visible.Contains(It.Key()))
            {
                if(It.Value().IsValid()) It.Value()->Destroy();
                It.RemoveCurrent();
            }
    }
    const FList* Players = nullptr;
    if (!Data->TryGetArrayField(TEXT("players"),Players)) return;
    TSet<FString> Active;
    for (const auto& Value:*Players)
    {
        auto D = Value->AsObject();
        const FString Id = D->GetStringField(TEXT("id"));
        Active.Add(Id);
        auto& B = Bodies.FindOrAdd(Id);
        B.Position = WorldPosition(D);
        B.Rotation = FRotator(FMath::RadiansToDegrees(D->GetNumberField(TEXT("pitch"))),
            -FMath::RadiansToDegrees(D->GetNumberField(TEXT("heading"))),
            FMath::RadiansToDegrees(D->GetNumberField(TEXT("roll"))));
        if (!B.Actor.IsValid())
        {
            B.Actor = Group(GetWorld());
            B.Actor->SetActorLocationAndRotation(B.Position,B.Rotation);
        }
        FString Model;
        D->TryGetStringField(TEXT("module"),Model);
        RenderForm(B,Model);
        if (Id==Self) Chosen=Model;
    }
    for (auto It=Bodies.CreateIterator(); It; ++It)
        if (!Active.Contains(It.Key()))
        {
            if (It.Value().Actor.IsValid()) It.Value().Actor->Destroy();
            It.RemoveCurrent();
        }
}

void AWorldDriver::SendControls()
{
    const auto Down=[this](FKey Key){return IsInputKeyDown(Key)?1:0;};
    const FString Packet=FString::Printf(TEXT("{\"gas\":%d,\"turn\":%d,\"brake\":%s,\"reset\":%s}"),
        Down(EKeys::W)-Down(EKeys::S),Down(EKeys::D)-Down(EKeys::A),
        Down(EKeys::SpaceBar)?TEXT("true"):TEXT("false"),WasInputKeyJustPressed(EKeys::R)?TEXT("true"):TEXT("false"));
    if (Packet!=LastControls || FPlatformTime::Seconds()>=SendAt)
    {
        Socket->Send(Packet); LastControls=Packet; SendAt=FPlatformTime::Seconds()+.24;
    }
    if (WasInputKeyJustPressed(EKeys::V))
    {
        TArray<FString> Options;
        Modules.GenerateKeyArray(Options); Options.Sort(); Options.Insert(FString(),0);
        const auto Next=Options[(Options.IndexOfByKey(Chosen)+1)%Options.Num()];
        Socket->Send(FString::Printf(TEXT("{\"select\":\"%s\"}"),*Next));
    }
    if (WasInputKeyJustPressed(EKeys::E)) Socket->Send(TEXT("{\"action\":true}"));
}

void AWorldDriver::PlayerTick(float DeltaSeconds)
{
    Super::PlayerTick(DeltaSeconds);
    if (!Chase.IsValid()) return;
    if (!Pending && Parcels.IsEmpty() && FPlatformTime::Seconds()>RetryMapAt) FetchCity();
    if (Socket && Socket->IsConnected()) SendControls();
    else if (FPlatformTime::Seconds()>=ReconnectAt) Connect();
    for (auto& Pair:Bodies)
    {
        auto& B=Pair.Value;
        if (!B.Actor.IsValid()) continue;
        const auto P=FMath::VInterpTo(B.Actor->GetActorLocation(),B.Position,DeltaSeconds,18);
        const auto R=FMath::RInterpTo(B.Actor->GetActorRotation(),B.Rotation,DeltaSeconds,18);
        B.Actor->SetActorLocationAndRotation(P,R);
        if (Pair.Key==Self)
        {
            if(bStream && !Pending && !Parcels.IsEmpty()) StreamTile(P);
            const FRotator Yaw(0,R.Yaw,0);
            Chase->SetActorLocationAndRotation(P-Yaw.Vector()*760+FVector(0,0,300),FRotator(-10,R.Yaw,0));
        }
    }
}


void AWorldDriver::StreamTile(FVector Position)
{
    const FIntPoint Center(FMath::FloorToInt(Position.Y/25600.),FMath::FloorToInt(-Position.X/25600.));
    if(Center!=LastCell) { EvictTiles(Center); LastCell=Center; }
    for (int32 Radius=0;Radius<=1;Radius++)
        for(int32 X=-Radius;X<=Radius;X++) for(int32 Z=-Radius;Z<=Radius;Z++)
        {
            const FIntPoint Cell=Center+FIntPoint(X,Z);
            if(Loaded.Contains(Cell) || RetryTileAt.FindRef(Cell)>FPlatformTime::Seconds()) continue;
            Pending=FHttpModule::Get().CreateRequest();
            Pending->SetURL(Origin+FString::Printf(TEXT("/tiles/%d/%d.json"),Cell.X,Cell.Y));
            Pending->SetVerb(TEXT("GET"));
            Pending->OnProcessRequestComplete().BindUObject(this,&AWorldDriver::OnTile,Cell);
            if(!Pending->ProcessRequest()) { Pending.Reset(); TileFailure(Cell); }
            return;
        }
}

void AWorldDriver::OnTile(FHttpRequestPtr Request,FHttpResponsePtr Response,bool Ok,FIntPoint Cell)
{
    Pending.Reset();
    if(Ok && Response && Response->GetResponseCode()==200)
    {
        auto Data=ParseObject(Response->GetContentAsString());
        if(Data && Data->HasTypedField<EJson::Array>(TEXT("lots")) &&
            Data->HasTypedField<EJson::Array>(TEXT("roads")))
        {
            Loaded.Add(Cell,Data);
            Failures.Remove(Cell);
            RetryTileAt.Remove(Cell);
            BuildCity(Data);
            return;
        }
    }
    TileFailure(Cell);
}

void AWorldDriver::TileFailure(FIntPoint Cell)
{
    int32& Attempts=Failures.FindOrAdd(Cell);
    Attempts=FMath::Min(Attempts+1,6);
    RetryTileAt.Add(Cell,FPlatformTime::Seconds()+(1<<Attempts));
}
