#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/PlayerController.h"
#include "Dom/JsonObject.h"
#include "Interfaces/IHttpRequest.h"
#include "WorldGameMode.generated.h"

class IWebSocket;
class ACameraActor;
class UProceduralMeshComponent;
class UInstancedStaticMeshComponent;
class UMaterialInterface;

UCLASS()
class AWorldGameMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AWorldGameMode();
};

struct FRemoteBody
{
    TWeakObjectPtr<AActor> Actor;
    FVector Position = FVector::ZeroVector;
    FRotator Rotation = FRotator::ZeroRotator;
    FString Model;
    int32 Version = -1;
};

UCLASS()
class AWorldDriver : public APlayerController
{
    GENERATED_BODY()
public:
    AWorldDriver();
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
    virtual void PlayerTick(float DeltaSeconds) override;
private:
    void Connect();
    void FetchCity();
    void OnCity(FHttpRequestPtr Request, FHttpResponsePtr Response, bool Ok);
    void Receive(const FString& Message);
    void SendControls();
    void BuildCity(const TSharedPtr<FJsonObject>& Data);
    void RenderLot(int32 Lot);
    void UpdateParts(AActor* Actor,const TSharedPtr<FJsonObject>& Form);
    TMap<FString,TWeakObjectPtr<AActor>> Exhibits;
    void RenderForm(FRemoteBody& Body, const FString& Id);
    UMaterialInterface* Paint(FColor Color);
    TSharedPtr<IWebSocket> Socket;
    FHttpRequestPtr Pending;
    FString Origin, Self, Chosen;
    TMap<FString, FRemoteBody> Bodies;
    TMap<FString, TSharedPtr<FJsonObject>> Modules;
    TMap<int32,TSharedPtr<FJsonObject>> Parcels, Edits;
    TMap<int32,TWeakObjectPtr<UProceduralMeshComponent>> Buildings;
    TWeakObjectPtr<ACameraActor> Chase;
    TWeakObjectPtr<AActor> District;
    UPROPERTY() TObjectPtr<UMaterialInterface> Base;
    UPROPERTY() TMap<uint32,TObjectPtr<UMaterialInterface>> Colors;
    UPROPERTY() TMap<FString,TObjectPtr<UStaticMesh>> Shapes;
    double ReconnectAt = 0, RetryMapAt = 0, SendAt = 0;
    FString LastControls;
    bool bStream = false;
    TMap<FIntPoint,TSharedPtr<FJsonObject>> Loaded;
    TMap<FIntPoint,double> RetryTileAt;
    TMap<FIntPoint,int32> Failures;
    TSharedPtr<FJsonObject> BaseDistrict;
    TWeakObjectPtr<UInstancedStaticMeshComponent> Streets;
    TSet<FString> RoadKeys;
    FIntPoint LastCell = FIntPoint(MAX_int32, MAX_int32);
    void AddStreets(const TSharedPtr<FJsonObject>& Data);
    void EvictTiles(FIntPoint Center);
    void TileFailure(FIntPoint Cell);
    void StreamTile(FVector Position);
    void OnTile(FHttpRequestPtr Request,FHttpResponsePtr Response,bool Ok,FIntPoint Cell);
};
