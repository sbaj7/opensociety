#include "WorldGameMode.h"
#include "Algo/Reverse.h"
#include "ProceduralMeshComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/StaticMesh.h"

namespace
{
using FList = TArray<TSharedPtr<FJsonValue>>;
FVector2D Point(const FList& P) { return FVector2D(-P[1]->AsNumber(),P[0]->AsNumber())*100; }
FVector Axis(const FList& P) { return FVector(-P[2]->AsNumber(),P[0]->AsNumber(),P[1]->AsNumber()); }
double Cross(FVector2D A,FVector2D B,FVector2D C)
{
    return (B.X-A.X)*(C.Y-A.Y)-(B.Y-A.Y)*(C.X-A.X);
}

// Ear clipping on the public footprint's simple outer ring.
void Extrude(const TArray<FVector2D>& Ring,double Z,double Height,double Scale,FVector2D Center,
    TArray<FVector>& Vertices,TArray<int32>& Faces)
{
    const int32 Base=Vertices.Num(), N=Ring.Num();
    TArray<int32> Remaining;
    for(int32 I=0;I<N;I++)
    {
        const FVector2D XY=Center+(Ring[I]-Center)*Scale;
        Vertices.Add(FVector(XY,Z)); Vertices.Add(FVector(XY,Z+Height));
        Remaining.Add(I);
        const int32 A=Base+2*I,B=Base+2*((I+1)%N);
        Faces.Append({A,A+1,B,B,A+1,B+1});
    }
    while(Remaining.Num()>=3)
    {
        const int32 M=Remaining.Num();
        bool Removed=false;
        for(int32 I=0;I<M;I++)
        {
            const int32 A=Remaining[(I+M-1)%M],B=Remaining[I],C=Remaining[(I+1)%M];
            if(Cross(Ring[A],Ring[B],Ring[C])<=0) continue;
            bool Inside=false;
            for(int32 J:Remaining)
                if(J!=A && J!=B && J!=C && Cross(Ring[A],Ring[B],Ring[J])>0 &&
                    Cross(Ring[B],Ring[C],Ring[J])>0 && Cross(Ring[C],Ring[A],Ring[J])>0)
                    { Inside=true; break; }
            if(Inside) continue;
            Faces.Append({Base+2*A+1,Base+2*C+1,Base+2*B+1});
            Remaining.RemoveAt(I); Removed=true; break;
        }
        if(!Removed) break;
    }
}
}

UMaterialInterface* AWorldDriver::Paint(FColor Color)
{
    if(!Base) return nullptr;
    const uint32 Id=Color.ToPackedARGB();
    if(auto* Found=Colors.Find(Id)) return Found->Get();
    auto* M=UMaterialInstanceDynamic::Create(Base,this);
    M->SetVectorParameterValue(TEXT("Color"),FLinearColor::FromSRGBColor(Color));
    if(Colors.Num()<1024) Colors.Add(Id,M);
    return M;
}

void AWorldDriver::BuildCity(const TSharedPtr<FJsonObject>& Data)
{
    auto Boxes=[this](FColor Color){
        auto* C=NewObject<UInstancedStaticMeshComponent>(District.Get());
        C->SetupAttachment(District->GetRootComponent());
        C->SetStaticMesh(Shapes.FindRef(TEXT("box")).Get());
        C->SetMaterial(0,Paint(Color));
        C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        C->RegisterComponent();
        return C;
    };
    if(!BaseDistrict)
    {
        BaseDistrict=Data;
        Boxes(FColor(130,130,128))->AddInstance(FTransform(FQuat::Identity,FVector(0,0,-50),FVector(50000,50000,1)));
        Streets=Boxes(FColor(56,62,72));
    }
    AddStreets(Data);
    for(const auto& V:Data->GetArrayField(TEXT("lots")))
    {
        const auto D=V->AsObject();
        const int32 Id=D->GetIntegerField(TEXT("id"));
        if(!Parcels.Contains(Id)) { Parcels.Add(Id,D); RenderLot(Id); }
    }
}

void AWorldDriver::AddStreets(const TSharedPtr<FJsonObject>& Data)
{
    for(const auto& Road:Data->GetArrayField(TEXT("roads")))
    {
        const auto& Pair=Road->AsArray();
        const auto& P=Pair[1]->AsArray();
        for(int32 I=1;I<P.Num();I++)
        {
            FVector A(Point(P[I-1]->AsArray()),0), B(Point(P[I]->AsArray()),0);
            if(A.X>B.X || (A.X==B.X && A.Y>B.Y)) Swap(A,B);
            const FString Key=FString::Printf(TEXT("%d,%d/%d,%d"), FMath::RoundToInt(A.X),
                FMath::RoundToInt(A.Y),FMath::RoundToInt(B.X),FMath::RoundToInt(B.Y));
            if(RoadKeys.Contains(Key)) continue;
            RoadKeys.Add(Key);
            Streets->AddInstance(FTransform((B-A).Rotation(),(A+B)*.5,FVector((B-A).Size()*.01+.5,11,.04)));
        }
    }
}

void AWorldDriver::EvictTiles(FIntPoint Center)
{
    auto Outside=[Center](FIntPoint Cell){
        return FMath::Abs(Center.X-Cell.X)>2 || FMath::Abs(Center.Y-Cell.Y)>2;
    };
    for(auto It=RetryTileAt.CreateIterator(); It; ++It)
        if(Outside(It.Key())) { Failures.Remove(It.Key()); It.RemoveCurrent(); }
    bool Changed=false;
    for(auto It=Loaded.CreateIterator(); It; ++It)
        if(Outside(It.Key())) { It.RemoveCurrent(); Changed=true; }
    if(!Changed) return;
    Streets->ClearInstances();
    RoadKeys.Reset();
    TSet<int32> Retained;
    auto Keep=[&](const TSharedPtr<FJsonObject>& Data){
        AddStreets(Data);
        for(const auto& V:Data->GetArrayField(TEXT("lots")))
            Retained.Add(V->AsObject()->GetIntegerField(TEXT("id")));
    };
    Keep(BaseDistrict);
    for(const auto& Tile:Loaded) Keep(Tile.Value);
    for(auto It=Buildings.CreateIterator();It;++It)
        if(!Retained.Contains(It.Key()))
        {
            Parcels.Remove(It.Key());
            if(It.Value().IsValid()) It.Value()->DestroyComponent();
            It.RemoveCurrent();
        }
}

void AWorldDriver::RenderLot(int32 Lot)
{
    auto D=Parcels.FindRef(Lot);
    if(!D) return;
    const auto Edit=Edits.FindRef(Lot);
    auto& Component=Buildings.FindOrAdd(Lot);
    if(!Component.IsValid())
    {
        Component=NewObject<UProceduralMeshComponent>(District.Get());
        Component->SetupAttachment(District->GetRootComponent());
        Component->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Component->RegisterComponent();
    }
    Component->ClearAllMeshSections();
    TArray<FVector2D> Ring;
    FBox2D Bounds(ForceInit);
    for(const auto& V:D->GetArrayField(TEXT("p")))
    {
        auto P=Point(V->AsArray());
        if(Ring.IsEmpty()||Ring.Last()!=P) {Ring.Add(P); Bounds+=P;}
    }
    if(Ring.Num()>2 && Ring[0]==Ring.Last()) Ring.Pop();
    if(Ring.Num()<3) return;
    double Area=0;
    for(int32 I=0;I<Ring.Num();I++) Area+=Cross(FVector2D::ZeroVector,Ring[I],Ring[(I+1)%Ring.Num()]);
    if(Area<0) Algo::Reverse(Ring);
    int32 Section=0;
    double Z=0;
    auto Tier=[&](double H,double S,FColor Tint){
        if(H<=0) return;
        TArray<FVector> Vertices,Normals;
        TArray<int32> Faces;
        Extrude(Ring,Z,H*100,S,Bounds.GetCenter(),Vertices,Faces);
        Normals.Init(FVector::ZeroVector,Vertices.Num());
        for(int32 I=0;I<Faces.Num();I+=3)
        {
            const auto& A=Vertices[Faces[I]];
            auto N=FVector::CrossProduct(Vertices[Faces[I+2]]-A,Vertices[Faces[I+1]]-A).GetSafeNormal();
            for(int32 J=0;J<3;J++) Normals[Faces[I+J]]+=N;
        }
        for(auto& N:Normals) N.Normalize();
        Component->CreateMeshSection(Section,Vertices,Faces,Normals,{}, {}, {},false);
        Component->SetMaterial(Section++,Paint(Tint));
        Z+=H*100;
    };
    const FList* Tiers=nullptr;
    if(Edit && Edit->TryGetArrayField(TEXT("tiers"),Tiers) && Tiers->Num())
        for(const auto& V:*Tiers)
        {
            auto T=V->AsObject();
            Tier(T->GetNumberField(TEXT("height")),T->GetNumberField(TEXT("scale")),FColor::FromHex(T->GetStringField(TEXT("color"))));
        }
    else if(Edit) Tier(Edit->GetNumberField(TEXT("height")),1,FColor::FromHex(Edit->GetStringField(TEXT("color"))));
    else Tier(D->GetNumberField(TEXT("h")),1,FColor(174+Lot%57,147+Lot%61,135+Lot%67));
}

void AWorldDriver::RenderForm(FRemoteBody& Body,const FString& Id)
{
    const auto Form=Modules.FindRef(Id);
    const int32 Rev=Form?Form->GetIntegerField(TEXT("rev")):0;
    if(Body.Model==Id && Body.Version==Rev) return;
    Body.Model=Id; Body.Version=Rev;
    UpdateParts(Body.Actor.Get(),Form);
}

void AWorldDriver::UpdateParts(AActor* Actor,const TSharedPtr<FJsonObject>& Form)
{
    TInlineComponentArray<UStaticMeshComponent*> Parts(Actor);
    int32 Index=0;
    auto Shape=[&](const FString& Name,FVector P,FVector S,FQuat Q,FColor Color){
        auto* C=Parts.IsValidIndex(Index)?Parts[Index]:nullptr;
        if(!C)
        {
            C=NewObject<UStaticMeshComponent>(Actor);
            C->SetupAttachment(Actor->GetRootComponent());
            C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            C->RegisterComponent();
        }
        C->SetStaticMesh(Shapes.FindRef(Name).Get());
        C->SetMaterial(0,Paint(Color));
        C->SetRelativeTransform(FTransform(Q,P,S));
        ++Index;
    };
    if(Form)
        for(const auto& V:Form->GetArrayField(TEXT("parts")))
        {
            const auto Part=V->AsObject();
            FQuat Q=FQuat::Identity;
            const FList* R=nullptr;
            if(Part->TryGetArrayField(TEXT("rot"),R))
                Q=FQuat(FVector::RightVector,-(*R)[0]->AsNumber())*
                    FQuat(FVector::UpVector,-(*R)[1]->AsNumber())*
                    FQuat(FVector::ForwardVector,(*R)[2]->AsNumber());
            Shape(Part->GetStringField(TEXT("shape")),Axis(Part->GetArrayField(TEXT("at")))*100,
                Axis(Part->GetArrayField(TEXT("size"))).GetAbs(),Q,FColor::FromHex(Part->GetStringField(TEXT("color"))));
        }
    else
    {
        Shape(TEXT("box"),FVector(0,0,62),FVector(4.45,1.98,.68),FQuat::Identity,FColor::Red);
        Shape(TEXT("box"),FVector(-12,0,109),FVector(2.35,1.72,.54),FQuat::Identity,FColor(32,42,59));
        for(float X:{-140.f,140.f}) for(float Y:{-90.f,90.f})
            Shape(TEXT("cylinder"),FVector(X,Y,37),FVector(.74,.74,.27),FQuat(FVector::ForwardVector,HALF_PI),FColor::Black);
    }
    for(int32 I=Index;I<Parts.Num();I++) Parts[I]->DestroyComponent();
}
