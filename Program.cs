using Backend.Data;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// ─── 1. Đăng ký DbContext với SQL Server ───────────────────────────────────
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// ─── 2. Đăng ký Controllers ─────────────────────────────────────────────────
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        // Giữ nguyên tên camelCase khi serialize JSON
        options.JsonSerializerOptions.PropertyNamingPolicy = null;
    });

// ─── 3. Cấu hình CORS — cho phép Frontend truy cập API ─────────────────────
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(
                "http://localhost:3000",    // Nếu dùng dev server
                "http://127.0.0.1:5500",   // Live Server của VS Code
                "http://localhost:5500",
                "null"                      // Mở file HTML trực tiếp (file://)
              )
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

// ─── 4. Thêm Swagger để test API ─────────────────────────────────────────────
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new() { Title = "CHCN API - Cửa hàng Công Nghệ", Version = "v1" });
});

var app = builder.Build();

// ─── 5. Tự động apply Migration khi khởi động ────────────────────────────────
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate(); // Tạo DB + chạy migration nếu chưa có
}

// ─── 6. Pipeline Middleware ───────────────────────────────────────────────────
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "CHCN API v1");
        c.RoutePrefix = string.Empty; // Swagger làm trang chủ
    });
}

app.UseCors("AllowFrontend");   // PHẢI đặt trước UseAuthorization
app.UseAuthorization();
app.MapControllers();

app.Run();
