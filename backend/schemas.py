"""API'nin aldığı ve döndüğü veri biçimleri (Pydantic)."""
import re
import unicodedata
from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


def sifre_kontrol(s: str) -> str:
    if len(s) < 8:
        raise ValueError("Şifre en az 8 karakter olmalı.")
    # Türkçe harfler (Ç Ğ İ Ö Ş Ü / ç ğ ı ö ş ü) de büyük/küçük harf sayılır
    if not any(c.isupper() for c in s) or not any(c.islower() for c in s) or not re.search(r"\d", s):
        raise ValueError("Şifre en az 1 büyük harf, 1 küçük harf ve 1 rakam içermeli.")
    if len(s.encode()) > 72:  # bcrypt sınırı
        raise ValueError("Şifre çok uzun.")
    return s


# ---------------------------------------------------------------- İstekler
class Kayit(BaseModel):
    ad: str
    soyad: str
    eposta: EmailStr
    sifre: str
    sifre_tekrar: str
    dogum_tarihi: str | None = None
    cinsiyet: str | None = None
    yetiskin_onay: bool
    kvkk_onay: bool
    kosul_onay: bool

    @field_validator("ad", "soyad")
    @classmethod
    def _isim(cls, v):
        # NFC: "İ" gibi harfler bazı klavyelerde harf + işaret olarak gelir; tek karaktere birleştirilir
        v = unicodedata.normalize("NFC", " ".join(v.split()))
        if len(v) > 50 or not re.fullmatch(r"[^\W\d_]+(?:[ '\-][^\W\d_]+)*", v):
            raise ValueError("Ad ve soyad yalnızca harf içermeli.")
        return v

    @field_validator("dogum_tarihi")
    @classmethod
    def _dogum(cls, v):
        if not v:
            return None
        try:
            d = date.fromisoformat(v)
        except ValueError:
            raise ValueError("Geçerli bir doğum tarihi girin.")
        bugun = date.today()
        if d > bugun or d.year < 1900:
            raise ValueError("Geçerli bir doğum tarihi girin.")
        yas = bugun.year - d.year - ((bugun.month, bugun.day) < (d.month, d.day))
        if yas < 18:
            raise ValueError("Bu uygulamayı yalnızca 18 yaşından büyükler kullanabilir.")
        return d.isoformat()

    @field_validator("cinsiyet")
    @classmethod
    def _cinsiyet(cls, v):
        return v if v in ("kadin", "erkek", "diger") else None

    @field_validator("sifre")
    @classmethod
    def _sifre(cls, v):
        return sifre_kontrol(v)

    @model_validator(mode="after")
    def _genel(self):
        if self.sifre != self.sifre_tekrar:
            raise ValueError("Şifreler eşleşmiyor.")
        if not (self.yetiskin_onay and self.kvkk_onay and self.kosul_onay):
            raise ValueError("Zorunlu onay kutularını işaretleyin.")
        return self


class Giris(BaseModel):
    eposta: EmailStr
    sifre: str
    beni_hatirla: bool = False


class Unuttum(BaseModel):
    eposta: EmailStr


class Sifirla(BaseModel):
    token: str
    yeni_sifre: str

    @field_validator("yeni_sifre")
    @classmethod
    def _s(cls, v):
        return sifre_kontrol(v)


class GorselJson(BaseModel):
    dosya_base64: str
    mime: str
    onay: bool = False
    bilgi: str = ""
    gorsel_kaynak: str = "galeri"
    bolge: str | None = None  # lezyonun vücut bölgesi (örn. FACE, ARM)


SINIFLAR = ("ACK", "BCC", "MEL", "NEV", "SCC", "SEK")


class TahminOzeti(BaseModel):
    """Telefonda (ya da sunucuda) üretilen model sonucu; LLM açıklaması için gönderilir."""
    sinif: Literal["ACK", "BCC", "MEL", "NEV", "SCC", "SEK"]
    sinif_adi: str = Field(max_length=60)
    olasilik: float = Field(ge=0, le=1)
    dagilim: dict[str, float] = {}
    kullanilan_bilgiler: list[str] = Field(default_factory=list, max_length=12)

    @field_validator("dagilim")
    @classmethod
    def _dagilim(cls, v):
        # yalnızca bilinen sınıflar ve 0-1 arası değerler (istemciden gelen veri LLM metnine girdiği için sınırlanır)
        return {k: round(float(x), 4) for k, x in v.items() if k in SINIFLAR and 0 <= float(x) <= 1}

    @field_validator("kullanilan_bilgiler")
    @classmethod
    def _bilgiler(cls, v):
        return [s[:60] for s in v]


class AciklamaIstek(BaseModel):
    tahmin: TahminOzeti
    metin: str = Field(default="", max_length=5000)   # kullanıcının "Lezyon Hakkında" metni
    bolge: str | None = Field(default=None, max_length=20)


class GoogleMobil(BaseModel):
    id_token: str


# ---------------------------------------------------------------- Yanıtlar
class KullaniciOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    kullanici_id: int
    ad: str
    soyad: str
    eposta: str
    dogum_tarihi: date | None = None  # mobil, yaşı hesaplayıp modele verir (offline için telefonda saklanır)
    cinsiyet: str | None = None


class GorselOut(BaseModel):
    gorsel_id: int
    hakkinda_id: int | None = None
    belirtiler: dict | None = None  # metinden çıkarılan belirtiler (True/False/None)
    tahmin: dict | None = None      # yapay zekâ tahmini (model yüklüyse)
    format: str
    boyut: int


class HastaneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    hastane_id: int
    ad: str
    tur: str | None = None
    il: str | None = None
    ilce: str | None = None
    enlem: float | None = None
    boylam: float | None = None
    mhrs_url: str | None = None
