from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsStaffMember, log_audit, permission_required
from apps.store.models import StoreSettings
from apps.store.serializers import StoreSettingsSerializer


class PublicStoreSettingsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        settings_obj = StoreSettings.get_solo()
        return Response(StoreSettingsSerializer(settings_obj, context={"request": request}).data)


class AdminStoreSettingsView(APIView):
    permission_classes = [IsStaffMember, permission_required("settings.manage")]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        settings_obj = StoreSettings.get_solo()
        return Response(StoreSettingsSerializer(settings_obj, context={"request": request}).data)

    def patch(self, request):
        settings_obj = StoreSettings.get_solo()
        serializer = StoreSettingsSerializer(
            settings_obj, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_audit(request.user, "update_store_settings", "StoreSettings", settings_obj.id, "Updated store settings", request=request)
        return Response(serializer.data)
