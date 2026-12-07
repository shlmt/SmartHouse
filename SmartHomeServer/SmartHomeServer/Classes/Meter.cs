namespace SmartHomeServer.Classes
{
    public class Meter
    {
        public string Id { get; set; }
        public string Name { get; set; }
        public string Value { get; set; }
        // optional, used by the dashboard for the unit label and the usage bar
        public string? Unit { get; set; }
        public double? Max { get; set; }
    }
}
