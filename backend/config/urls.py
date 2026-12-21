from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter

from apps.accounts.views import (
    AddressViewSet,
    AdminAuditLogView,
    AdminCustomerViewSet,
    AdminDeliveryWorkerViewSet,
    AdminPermissionListView,
    AdminRoleViewSet,
    AdminStaffViewSet,
    ChangePasswordView,
    CustomTokenRefreshView,
    LoginView,
    MeView,
    RegisterView,
)
from apps.catalog.views import (
    AdminCategoryViewSet,
    AdminProductViewSet,
    PublicCategoryDetailView,
    PublicCategoryListView,
    PublicProductDetailView,
    PublicProductListView,
)
from apps.delivery.views import (
    AdminDeliveryOversightListView,
    DeliveryAssignmentViewSet,
    DeliveryDashboardView,
    DeliveryWorkerProfileView,
)
from apps.notifications.views import (
    NotificationListView,
    NotificationMarkAllReadView,
    NotificationMarkReadView,
)
from apps.orders.views import (
    AdminDashboardStatsView,
    AdminOrderViewSet,
    AdminReportsView,
    CartClearView,
    CartItemAddView,
    CartItemDetailView,
    CartView,
    CustomerOrderDetailView,
    CustomerOrderListView,
    OrderCreateView,
    PublicOrderCancelRequestView,
    PublicOrderTrackView,
)
from apps.store.views import AdminStoreSettingsView, PublicStoreSettingsView

router = DefaultRouter()
router.register(r"addresses", AddressViewSet, basename="address")
router.register(r"admin/roles", AdminRoleViewSet, basename="admin-role")
router.register(r"admin/staff", AdminStaffViewSet, basename="admin-staff")
router.register(r"admin/customers", AdminCustomerViewSet, basename="admin-customer")
router.register(r"admin/delivery-workers", AdminDeliveryWorkerViewSet, basename="admin-delivery-worker")
router.register(r"admin/categories", AdminCategoryViewSet, basename="admin-category")
router.register(r"admin/products", AdminProductViewSet, basename="admin-product")
router.register(r"admin/orders", AdminOrderViewSet, basename="admin-order")
router.register(r"delivery/assignments", DeliveryAssignmentViewSet, basename="delivery-assignment")

urlpatterns = [
    path("django-admin/", admin.site.urls),
    # API Documentation
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    # Auth
    path("api/auth/login/", LoginView.as_view(), name="auth-login"),
    path("api/auth/register/", RegisterView.as_view(), name="auth-register"),
    path("api/auth/refresh/", CustomTokenRefreshView.as_view(), name="auth-refresh"),
    path("api/auth/me/", MeView.as_view(), name="auth-me"),
    path("api/auth/change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    # Public Store & Catalog
    path("api/store/settings/", PublicStoreSettingsView.as_view(), name="public-store-settings"),
    path("api/categories/", PublicCategoryListView.as_view(), name="public-categories"),
    path("api/categories/<slug:slug>/", PublicCategoryDetailView.as_view(), name="public-category-detail"),
    path("api/products/", PublicProductListView.as_view(), name="public-products"),
    path("api/products/<slug:slug>/", PublicProductDetailView.as_view(), name="public-product-detail"),
    # Cart & Checkout
    path("api/cart/", CartView.as_view(), name="cart"),
    path("api/cart/items/", CartItemAddView.as_view(), name="cart-add"),
    path("api/cart/items/<int:item_id>/", CartItemDetailView.as_view(), name="cart-item-detail"),
    path("api/cart/clear/", CartClearView.as_view(), name="cart-clear"),
    path("api/orders/", OrderCreateView.as_view(), name="order-create"),
    path("api/orders/track/", PublicOrderTrackView.as_view(), name="order-track"),
    path("api/orders/track/<str:order_number>/request-cancel/", PublicOrderCancelRequestView.as_view(), name="order-cancel-request"),
    # Customer Account Orders
    path("api/account/orders/", CustomerOrderListView.as_view(), name="customer-orders"),
    path("api/account/orders/<int:pk>/", CustomerOrderDetailView.as_view(), name="customer-order-detail"),
    # Delivery Portal
    path("api/delivery/dashboard/", DeliveryDashboardView.as_view(), name="delivery-dashboard"),
    path("api/delivery/profile/", DeliveryWorkerProfileView.as_view(), name="delivery-profile"),
    # Notifications
    path("api/notifications/", NotificationListView.as_view(), name="notifications-list"),
    path("api/notifications/<int:pk>/read/", NotificationMarkReadView.as_view(), name="notifications-read"),
    path("api/notifications/read-all/", NotificationMarkAllReadView.as_view(), name="notifications-read-all"),
    # Admin Endpoints
    path("api/admin/permissions/", AdminPermissionListView.as_view(), name="admin-permissions"),
    path("api/admin/audit-logs/", AdminAuditLogView.as_view(), name="admin-audit-logs"),
    path("api/admin/dashboard/", AdminDashboardStatsView.as_view(), name="admin-dashboard"),
    path("api/admin/reports/", AdminReportsView.as_view(), name="admin-reports"),
    path("api/admin/deliveries/", AdminDeliveryOversightListView.as_view(), name="admin-deliveries"),
    path("api/admin/store/settings/", AdminStoreSettingsView.as_view(), name="admin-store-settings"),
    # Router URLs
    path("api/", include(router.urls)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
