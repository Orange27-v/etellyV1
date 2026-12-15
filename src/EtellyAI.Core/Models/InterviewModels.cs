namespace EtellyAI.Core.Models;

public sealed record Question(
    string Id,
    string Text,
    string Role,
    string Competency,
    string Difficulty);

public sealed record TranscriptEvent(
    string Text,
    bool IsFinal,
    DateTimeOffset Timestamp);

public sealed record BulletAnchor(
    string Label,
    string Detail);

public sealed record TeleprompterResponse(
    string Id,
    string Question,
    string LeadThesis,
    IReadOnlyList<BulletAnchor> Bullets,
    string ClosingCue,
    string Timestamp,
    bool IsStreaming = false);

public sealed record AnswerScore(
    double Overall,
    double Structure,
    double Specificity,
    double TechnicalDepth,
    double Conciseness,
    IReadOnlyList<string> Improvements,
    string ModelAnswer);
